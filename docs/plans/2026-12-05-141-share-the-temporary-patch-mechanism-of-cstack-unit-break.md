# Plan: #141 — V2-1: Share the temporary patch mechanism of cstack unit break

Format: cstack-plan/2
Written by: cstack 0.4.1
Date: 2026-12-05
Ticket: https://github.com/gambitl/claude-code-stack/issues/141
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/protect-the-verification-loop.md`), ADRs in `docs/decisions/`
Branch: gambitl/shared-temporary-patch
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-05T14:07:14+01:00
Ready for review at: 2026-12-05T14:52:19+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Move the code that lets `cstack` change files for a moment, run the tests and put everything back, into one function that three commands can share.

- **What the title means**: `cstack unit break` (#101) proves a negative test by breaking a rule on purpose. It applies a patch to the code for a moment, runs the tests, removes the patch, and checks that every file is back. A patch is a file that lists changes to other files. A fingerprint, a hash of a file's content, proves that a file is back. This round trip is the "temporary patch mechanism".
- **Why we are doing it**: Two new checks of this epic need the same round trip. #143 runs a changed test without the code of its unit. #144 runs the old version of the tests before the push. The maintainer asked to reuse what exists, not to write a second copy.
- **For the user**: One tested mechanism instead of three slightly different ones. When a run stops in the middle of a patch, every command knows that the files may not be back.

**Goal.** This ticket moves the round trip of `cstack unit break` into one shared function, without changing what `cstack unit break` does. It also makes the commands that run tests or commit refuse to run while a patch may still be in place.

### Where things are today (read first)

* **The round trip**, on the branch `gambitl/unit-break` of #101, in `cstack/src/commands/unit-break.ts`. Everything runs inside `underLock` (line 200).
  * It first compares the files with `differingFiles(root, unit.files, green.unitFiles)` and looks for a leftover marker with `hasMarker` (lines 202 to 217).
  * It runs `git apply --check` (line 219), then writes the marker with `writeMarker()` (line 223) and removes it again on failure (line 225).
  * It applies the patch with `applyCopy()` (line 228, defined at line 114 as `git apply … --recount`).
  * It runs the tests with `runTests(root, testScript(commands, testFile), testFile, timeoutMs, { report: true, onSignal })` (line 251).
  * It removes the patch with `applyCopy("-R")` in a `finally` block (line 253).
  * It compares the fingerprints with `differingFiles` (line 257). When a file is not back, it exits 6 with `notBackText` (lines 258 to 260). Otherwise it removes the marker (line 262).
  * `onSignal` (lines 234 to 247) removes the patch when someone stops the process.
  * The lock is `withCommitLock(commitLockPath(root), n, lockWaitMs, underLock)` (line 268). `withCommitLock` lives in `cstack/src/commit-lock.ts` (line 88).
* **The helpers**, on the same branch, in `cstack/src/unit-break.ts`: `markerFolder` (line 53) gives `units/<n>/break-pending`. `markerPatch` (line 56), `hasMarker` (line 58), `removeMarker` (line 60), `writeMarker` (line 64), `differingFiles` (line 82) and `notBackText` (line 88) work on it. `unitFileHashes` lives in `cstack/src/unit-test-runs.ts` (line 42 on the branch).
* **Signals**: on the branch, `runTests` in `cstack/src/test-run.ts` takes an `onSignal` option (line 116) and calls it from `stop` (lines 140 to 150).
* **Today's marker checks**, on the branch: `cstack/src/commands/unit-break.ts` (line 203) and `checkUnit` in `cstack/src/commands/unit-commit.ts` (line 90).
* **What each command does**, on `main`:
  * `unit red`, `unit green` and `publish` run tests.
  * `unit commit` makes a commit.
  * `unit break` applies patches.
  * `next` writes the plan header and `current-run`.
  * `audit`, `doctor`, `guide`, `measure`, `plan section`, `plan status`, `unit order`, `version` and the `tracker` commands only read files.
* **A marker for a whole run**: today a marker belongs to one unit. #144 needs one at publish time, for the whole run, in the run folder that `runFolder()` gives (`cstack/src/run-state.ts`, lines 93 to 95).
* **The specification**: item 2 of the scope, and decision 3 of section 9, in `docs/projects/protect-the-verification-loop.md`.

### Scope

1. Move the round trip into one exported function, in a shared module such as `cstack/src/temporary-patch.ts`. It takes the repository root, the patch, the files that the patch may touch, the test command and the place of the marker.
2. The function computes the fingerprints of those files before it starts, and checks them at the end. It returns the test run, or a "not back" result that lists the files that differ.
3. Keep the lock, the marker, the signal handling and the "not back" message inside the shared function.
4. Let the marker live either in the folder of a unit or in the run folder, so that #144 can use it at publish time.
5. Make `cstack unit break` call the shared function. Its behaviour, its messages and its exit codes stay the same.
6. Make `unit red`, `unit green`, `unit break`, `unit commit` and `publish` refuse to run while any marker of the run exists. Their message says how to put the files back, as `notBackText` does.
7. Make every other command print a warning with the same advice when a marker exists, and then go on.
8. Replace the two marker checks of `unit-break.ts` and `unit-commit.ts` with the common check, so that no second copy remains.

### Acceptance (TDD)

* `cstack/test/temporary-patch.test.ts`: write first a case where a patch is applied, the tests run, and every file is back with the same fingerprint. See it fail, then pass.
* The same file: when the patch cannot be removed, the function returns "not back" with the files, and the marker stays.
* The same file: when the process is stopped during the test run, the files are put back.
* The existing tests of `cstack unit break` pass without change.
* With a marker present, `cstack unit green` refuses and gives the advice. `cstack audit` prints a warning and runs.
* Negative: with a marker present, `cstack unit commit` and `cstack publish` refuse.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: M** · Blocked by: #101, #134, #150 · Feeds: #143, #144

---

### CTO review — which commands refuse while a patch may be in place (2026-12-03)

1. The commands that run tests, apply patches or commit refuse while a marker exists. The other commands only print a warning, because they are what you use to look at a run that stopped. The maintainer accepted this on 2026-12-03. It makes decision 3 of the specification more precise without changing its intent.

### Decisions already taken upstream

These decisions come from section 9 of the specification page `docs/projects/protect-the-verification-loop.md`, and from the epic #137 (https://github.com/gambitl/claude-code-stack/issues/137). The maintainer accepted them on 2026-12-03, when the frame was approved.

1. The hook stops mistakes, not an agent that hides a command on purpose. A command such as `g""it push`, or a script that pushes, can escape it. The checks of `cstack` at the commit and at the publish step stay the real safety net. ADR-PVL-B records this limit.
2. US-2 runs only the test files concerned, with the per-file test command, so that the cost stays low in a large repository.
3. US-1 and US-2 reuse the marker of #101. Every `cstack` command refuses to run while a marker exists, and says how to put the files back.
4. When `agent_type` is missing or unknown, the hook asks the user instead of guessing.
5. US-2 runs a failing case once more. A case that fails and then passes does not block, and the pull request body lists it as unstable.

The CTO review block of the ticket makes decision 3 more precise. The commands that run tests, apply patches or commit refuse while a marker exists, and the other commands only print a warning. The maintainer accepted this on 2026-12-03.

The decisions block names three ADRs. None of them exists yet, and this ticket creates none of them:

- ADR-PVL-A explains how `cstack` checks a test that changed after its red step. Its status is "to create", and #143 creates it.
- ADR-PVL-B explains which guard does what, and the limit of the hook. Its status is "to create", and #146 creates it.
- ADR-PVL-C explains which versions of the tests the publish step runs, and when a declaration counts. Its status is "to create", and #144 creates it.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. With a marker present, `cstack unit green` refuses and gives the advice. `cstack audit` prints a warning and runs.
2. Negative: with a marker present, `cstack unit commit` and `cstack publish` refuse.

## Dependencies

clear

## Code mapping

#101, #134 and #150 are merged into `main`, so the line numbers below are those of `main` at `7770a93`. The ticket gives line numbers of the old branch of #101. They are close, but use these ones.

**The round trip of `cstack unit break` today.** Everything lives in `cstack/src/commands/unit-break.ts`.

- The patch bytes are read once (line 104). `checkPatch` (lines 111 and 112) gives them to git on standard input, with `--recount`. `applyCopy` (line 114) applies the private copy in the marker, never the file the user gave. The WHY comment at line 108 explains this, and the fix `97ded0e` made it so.
- The checks of the patch (`--numstat`, `--summary`, `forbiddenPatchPaths`) run before the lock (lines 118 to 137). They are specific to a break and stay in the command.
- `underLock` (lines 200 to 264) holds the shared part. It checks the marker of the unit and the files against the saved passing run (lines 201 to 217). It runs `git apply --check` (line 219), reads HEAD (line 221) and writes the marker (line 223). It removes the marker again when writing fails (line 225) or when the patch does not apply (lines 228 to 232). `onSignal` (lines 234 to 247) removes the patch and checks the files when cstack is stopped. The tests run with `runTests(..., { report: true, onSignal })` (line 251). The patch comes off in a `finally` block (line 253). The files are compared again (line 257). When a file is not back, the command prints `notBackText` and exits with 6 (lines 258 to 260). Otherwise it removes the marker (line 262) and judges the report (line 263), still under the lock.
- `judge` (lines 145 to 197) reads the report and saves the break. It is specific to a break and stays in the command.
- The lock is `withCommitLock(commitLockPath(root), n, lockWaitMs, underLock)` (line 268). The WHY comment at line 266 says that the lock covers everything from the marker to the saved result.

**The helpers.** `cstack/src/unit-break.ts` holds `fileList` (line 34), `markerFolder` (line 53, `units/<n>/break-pending`), `markerPatch` (line 56), `hasMarker` (line 58), `removeMarker` (line 60), `writeMarker` (lines 64 to 79), `differingFiles` (lines 82 to 85) and `notBackText` (lines 88 to 94). `writeMarker` copies each file of the patch into `files/`, then writes `break.patch`, and writes `marker.json` last, with `time`, `criterion`, `patch` and `files`. So a marker without `marker.json` means that the patch was never applied. `unitFileHashes` is in `cstack/src/unit-test-runs.ts` (line 42). It gives `null` for a path that is not a regular file.

**Signals.** `runTests` in `cstack/src/test-run.ts` (line 111) takes `onSignal` (line 116). `stop` (lines 140 to 151) kills the test group, calls `onSignal`, ignores any error of it, and sends the same signal again so that cstack ends.

**The lock.** `withCommitLock` is in `cstack/src/commit-lock.ts` (line 88). Its body names one unit number, and its refusal says "Another unit commit holds the lock: unit <n>, process <pid>." `commitLockPath` is in `cstack/src/commands/unit-commit.ts` (line 28). The lock lives in the git folder of the worktree, not in the run folder (WHY comment at line 19).

**The marker checks today.** `cstack unit break` checks only the marker of its own unit (lines 203 to 211). When the files of the unit match the saved passing run, it removes the marker, prints a line on standard output and goes on. `checkUnit` in `cstack/src/commands/unit-commit.ts` checks only the marker of its own unit too. It skips the file check while that marker exists (line 83, WHY comment at line 82), and it adds the marker problem (lines 106 to 108). `cstack/src/commands/unit-commit.ts` imports `differingFiles`, `fileList`, `hasMarker` and `markerFolder` from `cstack/src/unit-break.ts` (line 13).

**How each command finds its run.** The run folder is `runFolder(root, plan)` in `cstack/src/run-state.ts` (line 93), under the common git folder, so every worktree of the repository shares it. `locatePlan` in `cstack/src/plan/locate.ts` (line 43) takes `--plan`, or else the current run of the worktree (`readCurrentRun`, `cstack/src/run-state.ts` line 115).

- `unit red` and `unit green` share `prepareUnitTest` in `cstack/src/unit-test-command.ts` (line 46). It has a `beforeSettings` hook (line 51) and computes the run folder at line 101, after the arguments are checked. One check there covers both commands.
- `unit break` locates the plan at line 56 and computes the run folder at line 80.
- `unit commit` locates the plan at line 231 and gets the run folder at line 244.
- `publish` collects its refusals in `brokenRules` (`cstack/src/commands/publish.ts`, line 66) and prints "nothing was pushed, because <n> rule(s) are broken". It gets the run folder at line 206. The run folder already holds another publish file, `publish-tests.json` (`cstack/src/publish/record.ts`, line 34), which the code calls a "test marker". The new marker must not be confused with it.
- `next` (line 138), `plan section`, `plan status`, `unit order` and `report submit` use `locatePlan`. `audit` and `measure` take the plan file as an argument (`cstack/src/commands/audit.ts`, lines 130 and 144).
- `doctor`, `guide`, `version`, `skills install` and the four `tracker` commands have no plan. For them, the run can only be the current run of the worktree, when there is one.
- `cstack/src/cli.ts` dispatches every command from `HANDLERS` (line 53). The conventions file says that a command checks its arguments before it reads git. `cstack/test/manifest-implemented.test.ts` (line 47) runs every built command with an unknown flag. So a check in `cli.ts` before the dispatch would read git before the arguments are checked.

**Tests that fix today's behaviour.**

- `cstack/test/unit-break.test.ts` checks exact texts. The case at lines 295 to 305 checks the full text of `notBackText`. The case at lines 587 to 605 checks the refusal when the unit's own marker remains and a file differs. The case at lines 607 to 618 checks the removal of a marker that holds only `marker.json` with `{}`, and the line on standard output. The cases at lines 620 to 644 check the texts after SIGTERM. The case at lines 573 to 585 checks the copies, the patch and `marker.json` (`criterion`, `patch`, `files`, `time`). The cases at lines 646 to 669 check the lock. The ticket says that these tests pass without change.
- `cstack/test/unit-commit.test.ts` checks the exact text of today's marker problem (lines 145 to 160) and that the file problem stays silent while the marker exists (lines 235 to 249). Scope item 8 replaces that check, so these two cases change. Its other cases check the exact output of `fileList()`.
- `cstack/test/prompts.test.ts` (line 143) checks that `cstack/skills/resolve-issue/agents/implementer.md` (line 52) names exit code `6` and the folder `break-pending`.

**Documentation that describes the marker.** `README.md` describes the marker of `cstack unit break` (line 77) and the marker refusal of `cstack unit commit` (line 78). The manifest entry of `unit break` (`cstack/src/manifest.ts`, around line 183) lists exit code 6 and "an earlier break did not finish". The entry of `unit commit` lists exit code 1 for any refusal.

**Risks.**

- `cstack/src/commands/unit-break.ts` was fixed twice after its first build: `97ded0e` (apply the bytes that were checked) and `f07dac4` (a patch line that ends with spaces). The move must keep the bytes read once, the private copy in the marker, and `--recount`.
- The ticket asks two things that pull apart. `cstack unit break` must refuse while any marker of the run exists (scope item 6). Its tests must pass without change (acceptance), and one of them expects it to remove a marker of its own unit whose files are back and to go on.
- The message when files are not back names "unit <n>" and "its saved passing run". #143 and #144 need other words, but the text of `cstack unit break` must not change.
- The lock body names a unit number. #144 runs at publish time, for the whole run, with no unit.
- About fifteen command entry points would need the common check or warning. A check in `cli.ts` would break the rule that arguments come before git.
- #145 also changes `cstack/src/run-state.ts` and `cstack/src/manifest.ts`, and #142 changes the plan reader. A new manifest field or a change in those files can conflict.

**Governing decisions.** Upstream decision 3, made more precise by the CTO review block of the ticket. ADR-SIC-B (`docs/decisions/ADR-SIC-B-run-state.md`): the run state lives under the common git folder, and its files carry a format version. ADR-SIC-H (`docs/decisions/ADR-SIC-H-how-a-cstack-command-starts-and-ends.md`): a command prints through `io`, returns its exit code and never calls `process.exit()`. The WHY comments listed above, in `cstack/src/unit-break.ts` (line 62), `cstack/src/commands/unit-break.ts` (lines 108 and 266), `cstack/src/commands/unit-commit.ts` (lines 19 and 82) and `cstack/src/test-run.ts` (line 143), also count as decisions.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `cstack unit break` removes the marker of its own unit when the files of the unit match its saved passing run, and then goes on. Source: `cstack/src/commands/unit-break.ts`, line 211: "but the files of the unit match its saved passing run, so cstack removed its marker"
- A test of `cstack unit break` expects that removal for a marker that holds only a `marker.json` with `{}`. Source: `cstack/test/unit-break.test.ts`, line 610: "writeFileSync(join(markerOf(dir), "marker.json"), "{}");"
- `writeMarker` writes `marker.json` last, after the copies of the files and the patch. Source: `cstack/src/unit-break.ts`, line 78: "writeFileAtomic(join(folder, "marker.json")"
- `cstack unit break` applies the patch only after the marker is written. Source: `cstack/src/commands/unit-break.ts`, line 228: "const applied = applyCopy();"
- `cstack unit break` holds the unit-commit lock from the marker to the saved result. Source: `cstack/src/commands/unit-break.ts`, line 268: "const locked = await withCommitLock(commitLockPath(root), n, lockWaitMs, underLock);"
- `cstack unit commit` takes the same lock before it checks the unit. Source: `cstack/src/commands/unit-commit.ts`, line 244: "const result = await withCommitLock(lockPath, unit.number, lockWaitMs"
- `cstack unit red` and `cstack unit green` take only the lock of the plan file, to write a note, and not the unit-commit lock. Source: `cstack/src/unit-test-runs.ts`, line 126: "const lockPath = join(gitFolders(root).gitDir, "cstack", "plan-file.lock");"
- The refusal of the lock names the unit that holds it. Source: `cstack/src/commit-lock.ts`, line 121: "Another unit commit holds the lock: unit ${holder.unit}, process ${holder.pid}."
- The lock module already tells whether a process still runs. Source: `cstack/src/commit-lock.ts`, line 70: "function isRunning(pid: number): boolean {"
- `cstack unit commit` imports `differingFiles` and `fileList` from the module of the break. Source: `cstack/src/commands/unit-commit.ts`, line 13: "import { differingFiles, fileList, hasMarker, markerFolder } from "../unit-break.js";"
- `fileList` writes two spaces, the path and a line break for each file. Source: `cstack/src/unit-break.ts`, line 34: "files.map((file) => `  ${file}\n`).join("")"
- The run folder is the same for every worktree of the repository. Source: `cstack/src/run-state.ts`, line 92: "the same for every worktree"
- The run folder already holds a publish file that the code calls a test marker. Source: `cstack/src/publish/record.ts`, line 34: "export const readTestMarker = (folder: string) => readJson<TestMarker>(join(folder, "publish-tests.json"));"
- `cstack unit red` and `cstack unit green` compute the run folder in one shared place, after their arguments are checked. Source: `cstack/src/unit-test-command.ts`, line 101: "const base = { root: located.root, runDir: runFolder(located.root, located.relative), unit, planPath: located.path };"
- `cstack publish` collects its refusals in one list before it pushes. Source: `cstack/src/commands/publish.ts`, line 195: "const problems = brokenRules(located.root, plan, deps);"
- A test runs every built command with an unknown flag and expects exit code 2. Source: `cstack/test/manifest-implemented.test.ts`, line 47: "const code = await run([...words, "--cstack-unknown-flag"], io, entries);"
- `runTests` already takes the function that puts the files back when cstack is stopped. Source: `cstack/src/test-run.ts`, line 116: "options: { report?: boolean; onSignal?: () => void } = {},"
- `runTests` puts the files back when cstack receives SIGINT. Source: `cstack/src/test-run.ts`, line 158: "process.on("SIGINT", onInt);"
- `runTests` puts the files back when cstack receives SIGTERM. Source: `cstack/src/test-run.ts`, line 159: "process.on("SIGTERM", onTerm);"
- The lock decides that a process still runs only from its process id. Source: `cstack/src/commit-lock.ts`, line 72: "process.kill(pid, 0);"
- The run folder is named after the plan file only, whatever the worktree. Source: `cstack/src/run-state.ts`, line 94: "return join(gitFolders(cwd).commonDir, "cstack", "runs", planFileName(planFile).slice(0, -3));"
- Today the refusal of `cstack unit commit` sends the user to `cstack unit break` to remove the marker. Source: `cstack/src/commands/unit-commit.ts`, line 107: "again with a criterion and a patch: it removes the marker"
- Exit code 1 already means a refusal for every command. Source: `cstack/src/manifest.ts`, line 6: "/** Refused: a rule that cstack enforces said no. A crash also exits with 1. */"
- The implementer prompt says to report stuck on a marker only when `cstack unit break` refuses. Source: `cstack/skills/resolve-issue/agents/implementer.md`, line 52: "- `cstack unit break` exits with `6`, or names the folder `break-pending`."
- `cstack unit break` prints the test output before it checks whether the files are back. Source: `cstack/src/commands/unit-break.ts`, line 255: "printTestOutput(io, run.output);"
- `prepareUnitTest` is the one place where `cstack unit red` and `cstack unit green` find their unit. Source: `cstack/src/unit-test-command.ts`, line 46: "export function prepareUnitTest("
- `writeFileAtomic` creates the folder of a file before it writes the file, so a marker folder exists before its `marker.json` does. Source: `cstack/src/run-state.ts`, line 104: "mkdirSync(dirname(path), { recursive: true });"
- The test of the marker checks the fields of `marker.json` with `toMatchObject`, so more fields still pass. Source: `cstack/test/unit-break.test.ts`, line 582: "expect(info).toMatchObject({ criterion: 1, patch, files: ["src/a.ts"] });"
- The refusal of `cstack unit break` for a marker of its own unit whose file differs is checked word for word. Source: `cstack/test/unit-break.test.ts`, line 599: "expect(r.stderr).toBe("
- Every worktree root that `locatePlan` gives is resolved with `realpathSync`. Source: `cstack/src/plan/locate.ts`, line 48: "const root = realpathSync(top.stdout.trim());"

## Decisions

- This ticket builds on #101, #134 and #150, which are merged. #101 built `cstack unit break` and its marker in `cstack/src/unit-break.ts`. #134 made `cstack unit commit` compare the files of a unit with its saved passing run. #150 declared the per-case test report in `.cstack/settings.json`, so the units can name negative criteria. (2026-12-05, from the brief of the run)
- `cstack/src/commands/unit-commit.ts` imports `differingFiles()` and `fileList()` from `cstack/src/unit-break.ts`. When a unit moves either function, it updates that import too. The output of `fileList()` stays exactly the same: for each file, two spaces, the path, then a line break. The tests of `cstack/test/unit-commit.test.ts` check that exact text. (2026-12-05, from the brief of the run)
- #143 makes `cstack unit green` use the shared function of this ticket, and #144 makes `cstack publish` use it with a marker in the run folder. Keep the function general enough for both, as the scope says, but do not build their parts. (2026-12-05, from the brief of the run)
- Four tickets of epic #137 run at the same time, each in its own worktree: #140, #141, #142 and #145. #141 and #145 both change `cstack/src/run-state.ts`. #145 changes `cstack/src/manifest.ts`, and #142 changes the plan reader that other commands use. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-05, from the brief of the run)
- Do not change the version in `cstack/package.json`. (2026-12-05, from the brief of the run)
- Never change `.cstack/settings.json` in this branch. The independent review stops on any change of that file. (2026-12-05, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-05, from the brief of the run)
- This run uses the installed `cstack` 0.4.1 and its skills. Follow the installed skill and the guides that `cstack next` prints. They start every helper as a Claude Code sub-agent, and they run the units one after the other. (2026-12-05, from the brief of the run)
- Never start an Orca worker for a helper. Nobody in this run runs `orca orchestration`, `orca worktree create` or `orca worktree rm`, except the main conversation, which uses `orca orchestration` only to ask the coordinator about coordination and to send the final `worker_done`. The only exception that the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-05, from the brief of the run)
- The quality guards are part of `cstack`. `cstack unit red` checks each named test case, `cstack unit break` proves each negative criterion, and `cstack next --done plan` checks the facts of the plan. Do not apply them by hand on top. Follow the guides. (2026-12-05, from the brief of the run)
- This plan file is in format `cstack-plan/2`. (2026-12-05, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change the installed skills. Work around it, tell the user in the chat at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it in the chat. (2026-12-05, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-05, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-05, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-05, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-05, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-05, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-05, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-05, from the brief of the run)
- Run `cstack audit` and `cstack measure` with a home folder of their own, because today they open the session files of every project of this machine. Create a temporary folder outside the repository, with a `.claude/projects` folder inside it. Copy into it only the session folder of this worktree from `~/.claude/projects/`. Run `cstack audit <plan file> --home <temporary folder>`, and the same option for `cstack measure`. Remove the temporary folder after the retrospective, and say in the retrospective that the run used this home folder. (2026-12-05, from the brief of the run)
- The user watches the chat. Every stop of the skill goes to the user in the chat: the blocked-ticket stop, the question round, the approval gate of the plan and the questions after the build. Nobody answers them on the user's behalf, and nobody sends them to the coordinator. The approval gate waits for the user's explicit approval. A French "oui", "ok" or "go" counts as approval. (2026-12-05, from the brief of the run)
- The conversation with the user is in French. Everything written in the repository and on GitHub is in English. (2026-12-05, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-05, from the brief of the run)
- Never read, run or change the private work folders that the brief names, and never read the session folders of the comparison runs. (2026-12-05, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-05, from the brief of the run)
- Never install Graphify or Repowise. (2026-12-05, from the brief of the run)
- Never call a Jira or Linear connection, and never run `glab`. (2026-12-05, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-05, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the user in the chat. (2026-12-05, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change the installed skills. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-05, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, this plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-05, from the brief of the run)
- Before `cstack publish`, run two checks, and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`. It must exit with 0. Never print the private list. (2026-12-05, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-05, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-05, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-05, from the brief of the run)
- At the end, the main conversation reports to the coordinator with one `worker_done`, whatever the ending, and stays available afterwards to update the branch when another pull request merges. (2026-12-05, from the brief of the run)
- A marker is a folder whose name ends with `-pending`. It lives either in a unit folder of the run (`units/<n>/`) or directly in the run folder. A break keeps its folder `units/<n>/break-pending`. #144 picks its own name with the same ending, and the comment on #144 says so. (2026-12-05, assumption not asked)
- `marker.json` holds `time`, `pid`, `root`, `fingerprints` and the fields that the caller adds. `pid` is the process id of the command that wrote it. `root` is the root of the worktree where the patch is applied. `fingerprints` maps every watched file to its SHA-256 before the patch, or to null for a path that is not a regular file, as `unitFileHashes` gives it. For a break, the caller adds `criterion`, `patch` and `files`, as today. The writer builds the marker in a temporary folder next to it, `<parent>/<name>.<pid>.tmp`, whose name does not end with `-pending`. It writes `marker.json`, a copy of each file of the patch under `files/` and the patch as `break.patch` there. Then it renames that folder to the marker folder with `renameSync`, and only then applies the patch. So a folder whose name ends with `-pending` always holds `marker.json`, and a running writer is visible by its process id from the first moment. A temporary folder left by a killed writer holds no applied patch, so no command reads it. The WHY comment of the writer gives this reason. Unit 3 builds the writing. (2026-12-05, plan, after the second review of the plan)
- A marker folder without `marker.json` counts as a marker whose files are back, because the patch is applied only after `marker.json` exists. A `marker.json` that is not valid JSON, or that holds no `fingerprints`, as cstack 0.4.1 wrote it, is checked against the copies in the `files` folder of the marker: a file is not back when its copy differs from it or when it is missing. Unit 1 builds this. (2026-12-05, plan)
- `cstack publish` gives the marker refusal as one more line of its list of broken rules, so it pushes nothing. (2026-12-05, assumption not asked)
- `cstack unit commit` gives the marker refusal alone, as today: while a file of a marker differs, its other checks stay silent (WHY comment at line 82 of `cstack/src/commands/unit-commit.ts`). (2026-12-05, assumption not asked)
- The commands that only warn never remove a marker. (2026-12-05, assumption not asked)
- The shared function holds the unit-commit lock, as `cstack unit break` does today. The caller gives the number that the lock records. #144 decides which number `cstack publish` gives. (2026-12-05, assumption not asked)
- Every text that `cstack unit break` prints today stays word for word, including the advice, the line about a removed marker and the text of exit code 6. The plan gives the exact words of each new message. (2026-12-05, assumption not asked)
- `differingFiles()` and `fileList()` move to the shared module, and `cstack/src/commands/unit-commit.ts` imports them from there. The output of `fileList()` stays the same. (2026-12-05, assumption not asked)
- When a marker remains, the process that wrote it has ended, and every file it watches matches the fingerprint taken before the patch, the five refusing commands (`cstack unit red`, `unit green`, `unit break`, `unit commit` and `publish`) remove the marker, print one line that says so, and go on. They do this only when they run in the worktree that the marker records. From another worktree they refuse, and the message names the worktree of the marker. (2026-12-05, the user's answer to blocking question 1)
- The five refusing commands refuse while a marker of the run has a file that differs from its fingerprint, while the process that wrote it still runs, or when they run in another worktree than the one the marker records. (2026-12-05, the user's answer to blocking question 1)
- Only the commands that work on a run print the marker warning and then go on: `cstack next`, `audit`, `measure`, `plan status`, `plan section`, `unit order` and `report submit`. `cstack doctor`, `guide`, `version`, `skills install` and the four `tracker` commands print nothing about markers and read no run for it. (2026-12-05, the user's answer to blocking question 2)
- While the process that wrote a marker still runs, no command removes that marker. The refusing commands refuse, and the warning commands warn, with the same words. The message names the process id, says how a person checks whether that process still runs, for example with `ps -p <pid>`, and says how to put the files back when that process has ended and the files are not back. (2026-12-05, the user's answer to blocking question 3)
- A refusal because of a marker exits with 1. Only `cstack unit break` keeps exit code 6, when its own round trip leaves a file that is not back. The manifest gets no new exit code. (2026-12-05, accepted by default in the question round)
- Every marker message names the marker folder. It ends by telling a person that they may delete that folder once the files are right. (2026-12-05, accepted by default in the question round)
- The implementer prompt (`cstack/skills/resolve-issue/agents/implementer.md`) does not change in this ticket. The briefing at the end gives the text of a follow-up ticket that makes it cover the marker refusals of `cstack unit red`, `unit green` and `unit commit`. (2026-12-05, accepted by default in the question round)
- `cstack/src/temporary-patch.ts` is the shared module. `fileList` and `differingFiles` move into it unchanged, and `cstack/src/commands/unit-break.ts` and `cstack/src/commands/unit-commit.ts` import them from there. `cstack/src/unit-break.ts` keeps only what belongs to a break, such as `saveBreak`, `numstatPaths`, `forbiddenPatchPaths`, `markerFolder` and `notBackText`. Unit 1 moves the two functions. Unit 4 and unit 6 remove the helpers of `cstack/src/unit-break.ts` that no file uses any more. (2026-12-05, plan)
- `markersOfRun(runDir)` returns the markers of a run: every folder whose name ends with `-pending`, in each folder `units/<n>/` of the run folder and directly in the run folder. The unit folders come first, by unit number, then the run folder. Inside one folder, the markers come by name. A run folder that does not exist has no marker. Unit 1 builds this. (2026-12-05, plan)
- `markerState(folder, root)` gives the state of one marker for the command that runs in the worktree `root`. The checks come in this order. When `pid` names a process that still runs and is not the current process, the state is running. Otherwise, when `root` is given and differs from the root of the command, the state is another worktree. Both paths are compared after `realpathSync`, as `locatePlan` resolves its root, and a `root` that no longer exists counts as another worktree. Otherwise, the state is back when every watched file matches, and not back with the list of the files that differ. A marker without `pid` counts as ended, and a marker without `root` counts as written in the worktree of the command. A marker whose `pid` is the current process counts as ended, because a command never meets its own marker except after it returned. The process check reuses `isRunning` of `cstack/src/commit-lock.ts`, which unit 1 exports. Unit 1 builds this. (2026-12-05, plan)
- The words of a marker come from its place. A marker at `units/<n>/break-pending` is a break: <what> is `break of unit <n>`, <files> is `files of the unit`, and <reference> is `its saved passing run`. Every other marker is a temporary patch: <what> is `temporary patch`, <files> is `files`, and <reference> is `their state before the patch`. Unit 2 builds this. (2026-12-05, plan)
- The text of a marker whose files are back is exactly `An earlier <what> did not finish, but the <files> match <reference>, so cstack removed its marker.` Unit 2 builds it. (2026-12-05, plan)
- The text of a marker whose files are not back is exactly `` An earlier <what> did not finish, and these <files> differ from <reference>:\n<list>Its patch may still be on disk. Remove it with `git apply -R --recount <m>/break.patch` from the root of the repository, or copy the files back from <m>/files. `` Here `\n` is a line break, <list> is the output of `fileList` for the files that differ, and <m> is the absolute path of the marker folder. Unit 2 builds it. (2026-12-05, plan)
- The text of a marker whose process still runs is exactly `` Process <pid> is running a <what> right now, so its patch may be on the files. Wait until it ends. To see whether it still runs, use `ps -p <pid>`. If that process is not cstack, put the files back: remove the patch with `git apply -R --recount <m>/break.patch` from the root of the repository, or copy the files back from <m>/files. `` Unit 2 builds it. (2026-12-05, plan)
- The text of a marker of another worktree is exactly `` An earlier <what> did not finish in another worktree, <root>, so its patch may still be on the files there. Run this command in that worktree, or put the files back there: remove the patch with `git apply -R --recount <m>/break.patch` from the root of that worktree, or copy the files back from <m>/files. `` Here <root> is the `root` of the marker. Unit 2 builds it. (2026-12-05, plan)
- `reviewMarkers(root, runDir, remove)` returns the texts of the markers whose files are back and the texts of every other marker, each with its folder. When `remove` is true, it deletes each marker whose files are back. `refuseForMarkers(io, prefix, root, runDir, own)` and `warnForMarkers(io, prefix, root, runDir)` print them. `own` is optional. It names the marker folder of a round trip that is about to start. The prefix of a command is `cstack <the words of the command>: `, such as `cstack unit green: ` or `cstack plan status: `. Unit 2 builds these three functions. (2026-12-05, plan)
- `refuseForMarkers` removes each marker whose files are back and prints `<prefix><back text>` and a line break on standard output for each. For every other marker, it prints `<prefix><text><closing>` and a line break on standard error, keeps the marker, and returns exit code 1. When no marker is left, it returns nothing and the command goes on. Unit 2 builds this. (2026-12-05, plan)
- A refusal has one of three closings. When `own` names the marker and its files are not back, the closing is exactly ` Then run this command again. Nothing was applied.` So the refusal that `cstack unit break` prints today for the marker of its own unit stays word for word. When `own` is given and the refusal is about any other marker, or about the own marker in another state, the closing is exactly ` When the files are right, you may delete the folder <m> yourself. Then run this command again. Nothing was applied.` When `own` is not given, as in `cstack unit red`, `unit green`, `unit commit` and `publish`, the closing is exactly ` When the files are right, you may delete the folder <m> yourself. Then run this command again.` Unit 2 builds the three closings. (2026-12-05, plan, after the second review of the plan)
- `warnForMarkers` prints `<prefix>Warning: <text> When the files are right, you may delete the folder <m> yourself.` and a line break on standard error for every marker whose files are not back, or whose process still runs, or that belongs to another worktree. It never removes a marker, prints nothing for a marker whose files are back, and returns nothing, so the command goes on. Unit 2 builds this. (2026-12-05, plan)
- `runTemporaryPatch(options)` in `cstack/src/temporary-patch.ts` is the shared round trip. Its options are `root`, `runDir`, `marker` (the folder it writes, in a unit folder or directly in the run folder, with a name that ends with `-pending`), `patch` (the bytes, read once by the caller), `patchFiles` (the files the patch changes), `watched` (the files whose fingerprints it takes before the patch and compares after), `test` (`script`, `testFile`, `timeoutMs` and `report`, passed to `runTests`), `lock` (`path`, `number` and `waitMs`, passed to `withCommitLock`), `info` (more fields for `marker.json`), `io`, `prefix`, `words` (`stoppedBack`, a text, and `notBack(marker, files)`, a function that returns a text), and two optional callbacks, `beforeApply()` and `afterBack(run)`. Unit 3 builds it. (2026-12-05, plan)
- Inside the lock, `runTemporaryPatch` does these steps in order. It calls `refuseForMarkers` for every marker of the run, with its own marker folder as `own`. It calls `beforeApply`, which may return an exit code to stop. It runs `git apply --check --recount -` with the bytes on standard input. It takes the fingerprints of `watched`, writes the marker, and applies its private copy `<marker>/break.patch` with `git apply --recount`. It runs the tests with an `onSignal` function. It removes the patch with `git apply -R --recount <marker>/break.patch` in a `finally` block, prints the test output with `printTestOutput`, and compares the fingerprints. When every file is back, it removes the marker and calls `afterBack(run)`, still inside the lock. Unit 3 builds this. (2026-12-05, plan)
- `runTemporaryPatch` returns one of five results. `stopped` with an exit code means that the marker check or `beforeApply` refused after printing, and nothing was applied. `locked` with the message of the lock means that the lock did not come, and nothing was printed. `does not apply` with the words of git means that `git apply --check` or `git apply` refused, the marker is removed, and nothing was printed. `not back` with the files and the run means that a file differs from its fingerprint after the patch was removed, or that `git apply -R` failed. The function then printed `<prefix>git apply -R says: <the words of git>` and a line break when `git apply -R` failed, then `<prefix>` and the text of `words.notBack`, and it kept the marker. `back` with the run and the value of `afterBack` means that every file is back and the marker is removed. When writing the marker throws, the function removes the marker and throws the error again. Unit 3 builds this. (2026-12-05, plan)
- When cstack gets SIGINT or SIGTERM during the test run, the `onSignal` function of `runTemporaryPatch` removes the patch and compares the fingerprints. When every file is back, it removes the marker and prints `<prefix><words.stoppedBack>` and a line break on standard error. Otherwise it prints `<prefix>` and the text of `words.notBack` and keeps the marker. It never throws. Unit 3 builds this. (2026-12-05, plan)
- `cstack unit break` keeps its argument checks, its checks of the plan and the settings, and its checks of the patch (`--numstat`, `--summary` and the forbidden paths) before the round trip. It then calls `runTemporaryPatch` with the marker `units/<n>/break-pending`, the files of the patch, the files of the unit as `watched`, the commit lock of the worktree with the unit number, the `info` fields `criterion`, `patch` and `files`, and the words `stoppedBack` = `cstack was stopped, and the files of unit <n> are back as its saved passing run had them.` and `notBack` = `notBackText`. Its `beforeApply` is today's check that the files of the unit match the saved passing run, with today's text. Its `afterBack` is today's `judge`. It prints today's texts for `does not apply` and `locked`, and it exits with 6 for `not back`. Unit 4 builds this. (2026-12-05, plan)
- Every existing case of `cstack/test/unit-break.test.ts` passes without any change to that file, except new cases added at the end of a describe block. Unit 4 checks this. (2026-12-05, plan)
- `prepareUnitTest` in `cstack/src/unit-test-command.ts` calls `refuseForMarkers` right after it finds the unit and computes the run folder, before `beforeSettings`. So `cstack unit red` and `cstack unit green` refuse with exit code 1 while a marker of the run is not back. Unit 5 builds this. (2026-12-05, plan)
- `cstack unit commit` calls `reviewMarkers` with removal inside its lock, before its other checks. While a marker is left, it prints only the marker refusals, each as `cstack unit commit: <text><closing>`, and none of its other problems, and it exits with 1. It no longer calls `hasMarker`. The guard that kept its file check silent while a break marker existed goes away, because the marker refusal now comes alone. Unit 6 builds this. (2026-12-05, plan)
- `cstack publish` calls `reviewMarkers` with removal right after it locates the plan, before its other checks. Each marker that is left gives one item of its list of broken rules, `<text> When the files are right, you may delete the folder <m> yourself. Then run this command again.`, before every other item. So it pushes nothing. It prints the text of each removed marker as `cstack publish: <text>` on standard output. Unit 7 builds this. (2026-12-05, plan)
- `cstack audit` calls `warnForMarkers` with the prefix `cstack audit: ` once it knows the root and the run folder of its plan file, before it reads the session files. Unit 8 builds this. (2026-12-05, plan)
- `cstack next`, `cstack measure`, `cstack plan status`, `cstack plan section`, `cstack unit order` and `cstack report submit` call `warnForMarkers` once they know the root and the run folder of their plan, before their own output. Their prefixes are `cstack next: `, `cstack measure: `, `cstack plan status: `, `cstack plan section: `, `cstack unit order: ` and `cstack report submit: `. With the warning, their standard output and their exit code stay what they are without the marker. `cstack next` warns only when it works on a run. Unit 9 builds this. (2026-12-05, plan)
- The exit code 1 of `cstack unit red`, `cstack unit green` and `cstack unit break` in `cstack/src/manifest.ts` also names a marker of the run. For `cstack unit break`, the words "an earlier break did not finish" become "a marker of the run says that a patch may still be on the files". For `cstack unit red` and `cstack unit green`, the sentence ends with ", or a marker of the run says that a patch may still be on the files". No other entry of the manifest changes. Unit 4 changes the entry of `cstack unit break`, and unit 5 the two others. (2026-12-05, plan)
- `README.md` describes the refusals and the warnings of this ticket in the paragraphs of `cstack unit red`, `cstack unit green`, `cstack unit break`, `cstack unit commit` and `cstack publish`, and in one sentence about the commands that warn. It follows the documentation writing rules of the session. Unit 10 writes it. (2026-12-05, plan)
- A test that needs a running process other than the current one uses `process.ppid`, or a `sleep` child that it stops at the end. A test that needs an ended process uses the current process id, which counts as ended. Units 1 and 2 follow this. (2026-12-05, plan)

## Architecture

The ticket and the answers of the question round lock the approach, so no second blueprint was drawn. One module, `cstack/src/temporary-patch.ts`, holds three layers. The first layer reads the markers of a run and says, for each, whether its files are back. The second layer turns that state into one refusal or one warning per marker, with the same words for every command. The third layer is the round trip that `cstack unit break` runs today, moved into `runTemporaryPatch`, with callbacks for the checks and the judgment that belong to the caller. `cstack unit break` keeps its words through the words and callbacks that it passes. The five refusing commands and the seven warning commands each call the second layer once, after they know their plan, so no check runs before the arguments are checked.

## Implementation units

<!-- Phase plan writes the units here. Until then this section holds no unit. Every unit has the heading "### Unit <n>: <name>", numbered 1, 2, 3 with no gap. The heading carries no status, because the status comes from git. The lines of a unit come in this order:
- Files: one or more paths in backticks, separated by ", ". A path is relative to the repository root.
- Test: `<test file>`: <the case>   or   - No test: <reason>
  Write one Test line for each new case, one after the other. All the Test lines of a unit name the same test file, and that file also appears in Files. Never name the same case twice in a unit. A line that starts with two spaces after a Test line continues the case of that line.
  Write a case exactly as the JUnit report names it. For vitest, that is the titles of the describe blocks and the title of the test, joined by " > ".
- Negative criterion <k>: <the case that proves it>
  Write one line for each negative criterion that the unit covers, right after the Test lines. <k> is the number of the criterion in "Negative criteria". The case is one of the cases of the Test lines of this unit. A unit with a No test line has none of these lines.
- Minimum code:
- Refactor:
- Commit message: on one line only
- Depends on: unit numbers separated by ", ", or the word none
- Design specification: optional, for user-interface units only
- Blocked: <reason>, optional, written by the executor
- Worktree: <path, with ~/ in place of the home folder>, optional, written by older versions of cstack when a unit ran in a child worktree, never by a person
Free notes come after these lines.
Each unit commit carries the trailer "Cstack-Unit: <n>" in the final paragraph of its message, together with any other trailer such as Co-Authored-By. git does not read a trailer outside the final paragraph. A commit with two Cstack-Unit lines counts for both units. -->

### Unit 1: Read the markers of a run and whether their files are back
- Files: `cstack/src/temporary-patch.ts`, `cstack/src/unit-break.ts`, `cstack/src/commands/unit-break.ts`, `cstack/src/commands/unit-commit.ts`, `cstack/src/commit-lock.ts`, `cstack/test/temporary-patch.test.ts`
- Test: `cstack/test/temporary-patch.test.ts`: the markers of a run > lists the folders that end with -pending in the unit folders and in the run folder
- Test: `cstack/test/temporary-patch.test.ts`: the state of a marker > says back when every watched file matches its fingerprint
- Test: `cstack/test/temporary-patch.test.ts`: the state of a marker > lists the files that differ from their fingerprints
- Test: `cstack/test/temporary-patch.test.ts`: the state of a marker > says running while the process that wrote it still runs
- Test: `cstack/test/temporary-patch.test.ts`: the state of a marker > counts the current process as ended
- Test: `cstack/test/temporary-patch.test.ts`: the state of a marker > says another worktree when the marker names another root
- Test: `cstack/test/temporary-patch.test.ts`: the state of a marker > counts a folder without marker.json as back
- Test: `cstack/test/temporary-patch.test.ts`: the state of a marker > checks a marker without fingerprints against its copies
- Minimum code: Create `cstack/src/temporary-patch.ts`. Move `fileList` and `differingFiles` into it unchanged, and update the imports of `cstack/src/commands/unit-break.ts` and `cstack/src/commands/unit-commit.ts`. Add `markersOfRun` and `markerState` as `## Decisions` says. Export `isRunning` from `cstack/src/commit-lock.ts`.
- Refactor: None.
- Commit message: `feat(cli): read the markers of a run and whether their files are back`
- Depends on: none

The test file imports the new module with a dynamic `import()` inside each case. The output of `fileList` stays the same, and `cstack/test/unit-commit.test.ts` and `cstack/test/unit-break.test.ts` still pass.

### Unit 2: Refuse or warn for every marker of the run with the same words
- Files: `cstack/src/temporary-patch.ts`, `cstack/test/temporary-patch.test.ts`
- Test: `cstack/test/temporary-patch.test.ts`: the check of the markers > removes a marker whose files are back, says so on standard output, and goes on
- Test: `cstack/test/temporary-patch.test.ts`: the check of the markers > refuses a marker whose files differ, with the advice to put them back
- Test: `cstack/test/temporary-patch.test.ts`: the check of the markers > refuses a marker whose process still runs, keeps it, and says how to check the process
- Test: `cstack/test/temporary-patch.test.ts`: the check of the markers > refuses a marker of another worktree, keeps it, and names that worktree
- Test: `cstack/test/temporary-patch.test.ts`: the check of the markers > warns about a marker whose files differ, goes on, and removes no marker
- Test: `cstack/test/temporary-patch.test.ts`: the check of the markers > words a marker of the run folder as a temporary patch
- Test: `cstack/test/temporary-patch.test.ts`: the check of the markers > ends the refusal of its own marker whose files differ with the words of today
- Test: `cstack/test/temporary-patch.test.ts`: the check of the markers > tells how to delete the folder of its own marker whose process still runs
- Minimum code: Add `reviewMarkers`, `refuseForMarkers` and `warnForMarkers`, the words of a marker, its four texts and the three closings, exactly as `## Decisions` gives them.
- Refactor: None.
- Commit message: `feat(cli): refuse or warn while a marker of the run says that a patch may be on the files`
- Depends on: 1

Each case checks the exact text. The warning case also checks that a marker whose files are back is still on disk after the warning, so it checks one thing that is present and one that is absent.

### Unit 3: Share the round trip that applies a patch, runs the tests and puts the files back
- Files: `cstack/src/temporary-patch.ts`, `cstack/test/temporary-patch.test.ts`
- Test: `cstack/test/temporary-patch.test.ts`: the temporary patch > applies the patch, runs the tests and puts every file back with the same fingerprint
- Test: `cstack/test/temporary-patch.test.ts`: the temporary patch > returns the files that are not back and keeps the marker when the patch cannot be removed
- Test: `cstack/test/temporary-patch.test.ts`: the temporary patch > puts the files back when the process is stopped during the test run
- Test: `cstack/test/temporary-patch.test.ts`: the temporary patch > writes marker.json with the process, the worktree and the fingerprints before it applies the patch
- Test: `cstack/test/temporary-patch.test.ts`: the temporary patch > keeps its marker in the run folder when the caller places it there
- Test: `cstack/test/temporary-patch.test.ts`: the temporary patch > applies nothing while another marker of the run differs
- Minimum code: Add `runTemporaryPatch` and the writer of the marker, as `## Decisions` says. Reuse `runTests`, `withCommitLock`, `printTestOutput` and `unitFileHashes`.
- Refactor: None.
- Commit message: `feat(cli): share the round trip that applies a patch, runs the tests and puts the files back`
- Depends on: 2

The case of the stopped process starts the function in a child process and sends it SIGTERM, as the cases "puts the files back and removes the marker when cstack gets SIGTERM during the test" of `cstack/test/unit-break.test.ts` do with their loader hook. The fake test is a shell script, never a real tool.

### Unit 4: Make cstack unit break use the shared round trip
- Files: `cstack/src/commands/unit-break.ts`, `cstack/src/unit-break.ts`, `cstack/src/manifest.ts`, `cstack/test/unit-break.test.ts`
- Test: `cstack/test/unit-break.test.ts`: cstack unit break, a break that does not finish > refuses a break while a marker of another unit of the run differs, and applies nothing
- Minimum code: Replace the body of `underLock` and the call of `withCommitLock` with one call of `runTemporaryPatch`, as `## Decisions` says. Remove from `cstack/src/unit-break.ts` every helper that no file uses any more. Change the exit code 1 of `cstack unit break` in `cstack/src/manifest.ts` as `## Decisions` says.
- Refactor: None.
- Commit message: `feat(cli): make cstack unit break use the shared round trip and refuse any marker of the run`
- Depends on: 3

Every existing case of `cstack/test/unit-break.test.ts` must pass without change. The new case is added at the end of its describe block.

### Unit 5: Refuse cstack unit red and unit green while a marker of the run is left
- Files: `cstack/src/unit-test-command.ts`, `cstack/src/manifest.ts`, `cstack/test/unit-red-green.test.ts`
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit red and unit green, a marker of the run > cstack unit green refuses while a marker of the run differs, and gives the advice
- Test: `cstack/test/unit-red-green.test.ts`: cstack unit red and unit green, a marker of the run > cstack unit red refuses while a marker of the run differs, and gives the advice
- Negative criterion 1: cstack unit red and unit green, a marker of the run > cstack unit green refuses while a marker of the run differs, and gives the advice
- Minimum code: Call `refuseForMarkers` in `prepareUnitTest`, as `## Decisions` says. Change the exit code 1 of both commands in `cstack/src/manifest.ts`.
- Refactor: None.
- Commit message: `feat(cli): refuse cstack unit red and unit green while a marker of the run is left`
- Depends on: 2

Each case checks the exact refusal, the exit code 1, and that no run was saved.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack unit green, refusals before the test runs > exits with 2 for --timeout 0", "cstack unit green, refusals before the test runs > exits with 2 for --timeout abc", "cstack unit green, refusals before the test runs > exits with 2 for --timeout 1441", "cstack unit green, running the test > deletes the earlier passing run when the test reaches the timeout", "cstack unit green, running the test > deletes the earlier passing run when the test cannot start".

### Unit 6: Make cstack unit commit use the common check of the markers
- Files: `cstack/src/commands/unit-commit.ts`, `cstack/src/unit-break.ts`, `cstack/test/unit-commit.test.ts`
- Test: `cstack/test/unit-commit.test.ts`: cstack unit commit > refuses a unit while a break of it did not finish
- Test: `cstack/test/unit-commit.test.ts`: cstack unit commit > refuses a unit while a marker of another unit of the run differs
- Negative criterion 2: cstack unit commit > refuses a unit while a marker of another unit of the run differs
- Minimum code: Replace the two marker checks of `checkUnit` with one call of `reviewMarkers` inside the lock, as `## Decisions` says. Remove `hasMarker` from `cstack/src/unit-break.ts` when no file uses it.
- Refactor: None.
- Commit message: `feat(cli): make cstack unit commit refuse any marker of the run through the common check`
- Depends on: 2

The case "refuses a unit while a break of it did not finish" is rewritten: it writes a real marker whose `marker.json` names a file of the unit that differs, and it checks the new exact text. The case "leaves the files to the marker refusal while an earlier break did not finish" keeps its purpose. Its check that the text holds no "differ from its saved passing run" becomes a check that it holds no "The commit must hold the files that", because the new marker text says "differ" itself.

### Unit 7: Refuse cstack publish while a marker of the run is left
- Files: `cstack/src/commands/publish.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish refusals before any push > refuses while a marker of the run differs, and pushes nothing
- Negative criterion 2: cstack publish refusals before any push > refuses while a marker of the run differs, and pushes nothing
- Minimum code: Call `reviewMarkers` with removal in `publish`, and put each marker first in the list of broken rules, as `## Decisions` says.
- Refactor: None.
- Commit message: `feat(cli): refuse cstack publish while a marker of the run is left`
- Depends on: 2

The case uses the helpers of `cstack/test/helpers/publish-env.js` and checks that no forge client ran.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 8: Warn in cstack audit while a marker of the run is left
- Files: `cstack/src/commands/audit.ts`, `cstack/test/audit.test.ts`
- Test: `cstack/test/audit.test.ts`: cstack audit, a marker of the run > prints the warning and still prints the lines of the audit
- Minimum code: Call `warnForMarkers` in `audit`, as `## Decisions` says.
- Refactor: None.
- Commit message: `feat(cli): warn in cstack audit while a marker of the run is left`
- Depends on: 2

The case reuses the setup of a full run in `cstack/test/audit.test.ts`, adds a marker whose file differs, and checks the exact warning and the same standard output as without the marker.

### Unit 9: Warn in the other commands that read a run
- Files: `cstack/src/commands/next.ts`, `cstack/src/commands/measure.ts`, `cstack/src/commands/plan-status.ts`, `cstack/src/commands/plan-section.ts`, `cstack/src/commands/unit-order.ts`, `cstack/src/commands/report-submit.ts`, `cstack/test/marker-warning.test.ts`
- Test: `cstack/test/marker-warning.test.ts`: the marker warning > cstack next prints the warning and goes on
- Test: `cstack/test/marker-warning.test.ts`: the marker warning > cstack measure prints the warning and goes on
- Test: `cstack/test/marker-warning.test.ts`: the marker warning > cstack plan status prints the warning and goes on
- Test: `cstack/test/marker-warning.test.ts`: the marker warning > cstack plan section prints the warning and goes on
- Test: `cstack/test/marker-warning.test.ts`: the marker warning > cstack unit order prints the warning and goes on
- Test: `cstack/test/marker-warning.test.ts`: the marker warning > cstack report submit prints the warning and goes on
- Minimum code: Call `warnForMarkers` in the six commands, as `## Decisions` says.
- Refactor: None.
- Commit message: `feat(cli): warn in the commands that read a run while a marker of the run is left`
- Depends on: 2

Each case runs the command once without the marker and once with a marker whose file differs. It checks the exact warning on standard error, and the same standard output and exit code in both runs.

### Unit 10: Describe the refusals and the warnings in the README
- Files: `README.md`
- No test: prose only, in the paragraphs of `README.md` that `## Decisions` names.
- Minimum code: Update the paragraphs of `cstack unit red`, `cstack unit green`, `cstack unit break`, `cstack unit commit` and `cstack publish`, and add one sentence about the commands that warn.
- Refactor: None.
- Commit message: `docs: say which commands refuse or warn while a marker of the run is left`
- Depends on: 4, 5, 6, 7, 8, 9

## Documentation duties

- The paragraphs of `cstack unit red`, `cstack unit green`, `cstack unit break`, `cstack unit commit` and `cstack publish` in `README.md`: applies, written by unit 10.
- The exit codes of `cstack unit red`, `cstack unit green` and `cstack unit break` in `cstack/src/manifest.ts`: applies, written by units 4 and 5.
- A comment on this ticket (#141) that says what was built and what is left: applies, written to the ticket by the document phase.
- A comment on the ticket that makes `cstack unit green` check a changed test (#143), and one on the ticket that runs the old tests at publish time (#144): applies, written by the document phase. Each says how to call `runTemporaryPatch`, that a marker folder name ends with `-pending`, which words a marker gets from its place, and which number goes into the lock.
- The specification page `docs/projects/protect-the-verification-loop.md`: applies, written by the document phase. Section 9 gets one sentence under decision 3 that records the answers of this run: a marker whose files are back is removed by the refusing commands of its own worktree, a marker whose process runs is never removed, and only the commands that work on a run warn.
- An ADR: does not apply. The specification and the answers of this run decide the rules, and the marker stays a run record of ADR-SIC-B.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: A marker whose files are back
When a marker remains but every file it watches is back as it was before the patch, and the process that wrote it has ended, may the commands that refuse (`cstack unit red`, `unit green`, `unit break`, `unit commit` and `publish`) remove that marker, say so in one line, and go on? My recommendation is yes. They would then refuse only while a file still differs, or while the process that wrote the marker still runs. Without this, `cstack unit break` has to keep its own special case for the marker of its unit, because one of its tests expects it to remove that marker and go on.
- For: the user
- Answer: yes, with one limit: a command removes such a marker only when it runs in the worktree that the marker records. The user, on 2026-12-05, accepting the recommendation of the question round.

### Question 2: Which commands print the warning
Scope item 7 asks every other command to print a warning. May the commands that do not work on a run stay silent? They are `cstack doctor`, `guide`, `version`, `skills install` and the four `tracker` commands. My recommendation is yes. Only the commands that work on a run would warn: `cstack next`, `audit`, `measure`, `plan status`, `plan section`, `unit order` and `report submit`. The commands without a run would otherwise need a git call each, only to find the current run of the worktree.
- For: the user
- Answer: yes. Only `cstack next`, `audit`, `measure`, `plan status`, `plan section`, `unit order` and `report submit` warn. The user, on 2026-12-05, accepting the recommendation of the question round.

### Question 3: A marker while its process still runs
What should a command do when it meets a marker whose process still runs, for example a `cstack unit break` that is running its test in the same worktree? I checked the code: `cstack unit red`, `unit green` and `publish` do not take the unit-commit lock, so they can meet the marker of a break that is still running. The advice to remove the patch with `git apply -R` would then remove it a second time. My recommendation: the marker records the process id and the worktree of the command that wrote it. While that process runs, the refusing commands refuse with "a patch is on the files right now, wait for process <pid> to end". They never give the advice to put the files back, and no command removes that marker. The other commands warn with the same words.
- For: the user
- Answer: yes, and the message also tells a person how to check that process and how to put the files back. The user, on 2026-12-05, accepting the recommendation of the question round.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- Scope item 6 says that `unit red`, `unit green`, `unit break`, `unit commit` and `publish` refuse while any marker of the run exists. Now they remove a marker whose files are back and whose process has ended, when they run in the worktree that the marker records. They refuse while a file differs, while the process still runs, or when they run in another worktree. Blocking question: 1
- Scope item 7 says that every other command prints a warning. Now only the commands that work on a run warn, and `doctor`, `guide`, `version`, `skills install` and the `tracker` commands stay silent. Blocking question: 2

## Review log

Impact notes (2026-12-05). The branch removed `markerPatch`, `hasMarker`, `removeMarker` and `writeMarker` from `cstack/src/unit-break.ts`, and moved `fileList` and `differingFiles` to `cstack/src/temporary-patch.ts`. A search of `cstack/src`, `cstack/test`, the skills, the guides, the README and `docs/` finds no caller left outside the diff. Only the specification page `docs/projects/protect-the-verification-loop.md` still names these functions as history, and that is fine. The files that usually change with `cstack/src/commands/unit-break.ts` are its test, `cstack/src/unit-break.ts`, `cstack/src/manifest.ts`, `cstack/test/manifest.test.ts` and `cstack/test/cli.test.ts`. The branch touched the first three. The manifest tests run in the full test run below.

Findings of the four reviewers (2026-12-05).

- Correctness: one important finding. `cstack plan section`, `unit order`, `next` and `report submit` failed with exit code 3 for a plan file name without a run folder, such as `_draft.md`, because the new warning called `runFolder`. Fixed in the fix commit with the shared helper `warnForRun`, which skips the warning for such a name. A new case in `cstack/test/marker-warning.test.ts` failed without the fix and passes with it. Two races, a stale marker removed without the lock and two worktrees on one marker, were below the threshold and are recorded as follow-ups.
- Security: no finding at 80 or above. The two notes are the race of the unlocked marker check in `unit red`, `unit green` and `publish`, and the removal of a live marker by a second worktree. Both are follow-ups, because the plan says the units run one after the other and the old code had no check at all.
- Conventions: no finding at 80 or above. Notes below the threshold: the import cycle between `temporary-patch.ts` and `unit-test-command.ts`, which is safe because both are used only at call time, and the closing sentence that `publish` types again. Declined: both follow the Decisions as written. The README sentence of `unit break` that carries three conditions stays as the plan words it.
- Simplicity: four small findings. Fixed: the duplicate `gitText` helper. Declined: the `files` field of the "not back" result (the plan fixes it for the next tickets) and the `!` after `afterBack`, which is safe because the only caller passes it.

Tests: `npm run typecheck` and the full `npm test` pass in `cstack/` (113 files, 2057 tests).

Independent review: none. The reviewer changed nothing and found no bug, no security problem, no missing acceptance criterion and no broken convention. It ran the full tests, and 113 files and 2057 tests passed. Judgment calls for the pull request body:

- The import cycle between `temporary-patch.ts` and `unit-test-command.ts` is safe, because both are used only at call time.
- When a process id is reused by another program, a marker counts as running until a person deletes its folder. The message tells the person how.
- A writer killed before the rename leaves a harmless `<name>.<pid>.tmp` folder in the run folder.
- `cstack unit break` reads the HEAD commit after the patch is removed. The result is the same, because the lock is held.
- `unit red`, `unit green` and `publish` check the markers without the lock. This is a follow-up.
- `report-submit.ts` changes `import type` into `import { type }`. This is harmless churn.

## Briefing

### What you should know about what was built

The round trip of `cstack unit break` now lives in one shared function, `runTemporaryPatch` in `cstack/src/temporary-patch.ts`. `cstack unit break` calls it and prints exactly the same texts: its existing tests pass, and their file only gained one case. `unit red`, `unit green`, `unit break`, `unit commit` and `publish` refuse while a marker of the run is left, and the seven commands that read a run only warn. So the ticket does what it asked, with the two changes you approved in the question round.

**What you need to do.**

- File the follow-up ticket for the implementer prompt. Its text is in the details below. It matters more than it looks, because every marker message now ends with "you may delete the folder yourself". An implementer agent reads that sentence too, and today its prompt only tells it to stop for `cstack unit break`.

**What to watch.**

- `cstack unit red`, `unit green` and `publish` check and remove markers without the commit lock. If one of them runs in the same worktree at the exact moment a break starts, it could delete the new marker while the patch is on the files. The skill never runs two cstack commands at once in one worktree, so this cannot happen in a normal run.
- After a reboot or a `kill -9`, the process id in a marker can belong to another program. The five refusing commands then refuse until someone deletes the folder. The message says how, so watch whether people find it clear.

**What changed since the plan.**

- The warning now skips a plan file whose name has no run folder, such as `_draft.md`. Without that, four commands failed with exit code 3. The review found it, and a new test covers it.
- `cstack unit break` reads the HEAD commit after the patch comes off, not before. The result is the same, because the lock is held the whole time.

#### Details

What was built, and whether it meets the ticket. The shared module `cstack/src/temporary-patch.ts` holds three layers: `markersOfRun` and `markerState` (lines 30 and 69) read the markers, `reviewMarkers`, `refuseForMarkers` and `warnForMarkers` (lines 105, 137 and 153) turn them into texts, and `runTemporaryPatch` (line 226) is the round trip. `cstack/src/commands/unit-break.ts` now calls it (line 209), with `beforeApply` holding today's check against the saved passing run and `afterBack` holding `judge`. `git diff main...HEAD -- cstack/test/unit-break.test.ts` shows 15 lines added and none removed, so the acceptance item "the existing tests of `cstack unit break` pass without change" holds. I ran `temporary-patch.test.ts`, `marker-warning.test.ts`, `unit-break.test.ts` and `unit-commit.test.ts` again on 2026-12-05: 4 files and 120 tests pass. The review log records the full `npm test` (113 files, 2057 tests) and `npm run typecheck` passing. `origin/main` has not moved since the branch started, so no update is needed yet. Scope items 6 and 7 changed as blocking questions 1 and 2 decided, and the section "Changes to what the ticket fixes" records both.

The follow-up ticket for the implementer prompt (non-blocking for this ticket; it was accepted by default in the question round, and this is the text the plan promised). It is a new GitHub issue in this repository, with the `skill` label, written for the maintainer. Title: "Make the implementer prompt stop on a marker refusal of any cstack command". Body: "After #141, `cstack unit red`, `cstack unit green`, `cstack unit commit` and `cstack publish` can refuse because a marker of the run is left. A marker is a folder whose name ends with `-pending`. The implementer prompt (`cstack/skills/resolve-issue/agents/implementer.md`, line 52) tells the implementer to report stuck only when `cstack unit break` exits with `6` or names `break-pending`. Change that line so that it covers every cstack command: when any cstack command names a folder that ends with `-pending`, report stuck at once, quote the message, never commit, and never delete that folder. Every marker message ends by telling a person that they may delete the folder once the files are right. The prompt must say that this sentence is for the user, not for the implementer. `cstack/test/prompts.test.ts` (line 143) checks today's line, so update it in the same change." Until this ticket is done, the risk only exists in runs that use a cstack version that contains #141. The installed 0.4.1 does not.

The unlocked check of the markers (non-blocking; the work is correct for the way the skill runs today). `prepareUnitTest` calls `refuseForMarkers` (`cstack/src/unit-test-command.ts`, line 104), and `publish` calls `reviewMarkers` with removal (`cstack/src/commands/publish.ts`, line 196), both outside the unit-commit lock. `reviewMarkers` decides "back" and then calls `rmSync` on the folder (`cstack/src/temporary-patch.ts`, line 118). The bad order is this. A `cstack unit green` reads a stale marker whose process has ended and whose files are back. A `cstack unit break` of the same worktree then removes that stale marker, renames its new marker into place (line 216) and applies its patch. The `cstack unit green` then deletes the folder, which is now the live marker. The `finally` block of the break fails on a missing `break.patch`, and the files stay patched with no marker. It needs two cstack commands at once in one worktree, which the skill does not do, because the units run one after the other. The correctness and security reviewers both noted it below their threshold. Question for the maintainer, word for word: "`cstack unit red`, `unit green` and `publish` remove a marker whose files are back without holding the unit-commit lock. If one of them runs in the same worktree at the moment a `cstack unit break` starts, it can delete the new marker of that break while its patch is on the files. Should a follow-up ticket make that removal safe, for example by renaming the marker aside and checking its process id again before deleting it?" A rename aside is cheaper than taking the lock, because the lock would make `cstack unit green` wait for a whole break test run.

A reused process id (non-blocking, a judgment the plan accepted). `markerState` checks the process before the files (`cstack/src/temporary-patch.ts`, line 77), and `isRunning` only sends signal 0 (`cstack/src/commit-lock.ts`, line 72). So a marker whose id now belongs to another program stays "running" even after the files are put back, and only deleting the folder ends the refusal. Every refusal now carries the sentence about deleting the folder, including the ones of `cstack unit break` (lines 141 to 146), as the second plan review asked. This is the reason the implementer prompt matters: the way out for a person is the wrong move for an agent.

What changed since the plan. The fix commit `7d7e698` added `warnForRun` (`cstack/src/temporary-patch.ts`, line 163). It skips the warning when `runFolder` throws a `RunStateError`, which happens for a plan file name without a run folder, such as `_draft.md` or a name with wildcard characters. `cstack audit` and `cstack plan status` still call `runFolder` directly, which is fine, because they already called it before this ticket and fail the same way. `cstack unit break` now reads `headCommit` inside `afterBack` (`cstack/src/commands/unit-break.ts`, line 223), after the patch is removed, instead of before the patch. The lock is held throughout, so the commit is the same. `gitText` moved into the shared module and is exported. `report-submit.ts` changed `import type` into `import { type }`, which is harmless churn. The executor noted that the README of unit 10 was not checked against the code during the build. I read the README diff: it matches the code, including the removal only in the worktree that the marker records and the list of warning commands.

Earlier questions and how they were resolved. Blocking question 1 is built in `reviewMarkers` and `markerState`: a marker whose files are back is removed only when `root` matches the command's worktree after `realpathSync` (lines 78 to 81). Blocking question 2 is built: only `next`, `audit`, `measure`, `plan status`, `plan section`, `unit order` and `report submit` call the warning, and the other commands are untouched. Blocking question 3 is built: the running text names the process, gives `ps -p <pid>` and gives the way to put the files back (line 121). The two items added after the plan was drafted are built too. The three closings of a refusal are at lines 141 to 146, and the marker is written in a `.tmp` folder and renamed into place (lines 204 to 221). The non-blocking question on the implementer prompt is still open, and its follow-up text is above.

A small wording point in the specification page. Decision 3 of `docs/projects/protect-the-verification-loop.md` still starts with "Every `cstack` command refuses to run while a marker exists", and the next sentence says that some commands only warn. The added sentences make the meaning clear, so I left it, but a reader could stop on the first sentence.

I checked security, data model lock-in, scale, operations and cost, and reversibility, and found nothing beyond the points above. The marker format only gained fields, and markers written by cstack 0.4.1 are still read.

## Non-blocking questions

- The implementer prompt (`cstack/skills/resolve-issue/agents/implementer.md`, line 52) tells the implementer to report stuck when `cstack unit break` exits with 6 or names `break-pending`. After this ticket, `cstack unit red`, `unit green` and `unit commit` can also refuse because of a marker, and the prompt does not name them. Should a follow-up ticket make the prompt cover these refusals? For: the maintainer.
- `cstack unit red`, `unit green` and `publish` remove a marker whose files are back without holding the unit-commit lock. If one of them runs in the same worktree at the moment a `cstack unit break` starts, it can delete the new marker of that break while its patch is on the files. Should a follow-up ticket make that removal safe, for example by renaming the marker aside and checking its process id again before deleting it? For: the maintainer.

## Pull request

Title: feat(cli): share the temporary patch mechanism of cstack unit break

````markdown
## What this does

`cstack unit break` proves a negative test by applying a patch for a moment, running the tests and taking the patch off again. This pull request moves that round trip into one shared function, `runTemporaryPatch`, in `cstack/src/temporary-patch.ts`. The next two tickets of the epic, #143 and #144, need the same round trip, so they can now call it instead of writing a second copy.

`cstack unit break` behaves as before. Its existing tests pass without change, and one new case was added at the end of its test file.

## What changes for the commands

A marker is a folder, with a name that ends in `-pending`, that says a patch may still be on the files. The commands that run tests, apply patches or commit now refuse while any marker of the run is left: `unit red`, `unit green`, `unit break`, `unit commit` and `publish`. Their message says how to put the files back.

The other commands that read a run only print the same advice as a warning, and then go on: `next`, `audit`, `measure`, `plan status`, `plan section`, `unit order` and `report submit`. A refusing command removes a marker whose files are back, but only in the worktree that the marker records, and never while the process that wrote the marker still runs. The two old marker checks in `unit break` and `unit commit` are gone.

## Decisions and why

- The marker is written in a temporary folder and renamed in one step. So a folder that ends in `-pending` always holds `marker.json`, and a writer that died before the rename has applied no patch.
- Markers from cstack 0.4.1 have no fingerprints, so they are checked against the copies in their `files/` folder.
- No ADR was written. The specification page `docs/projects/protect-the-verification-loop.md` decides these rules, and decision 3 of its section 9 now records the answers of this run.

## Files

The new module is `cstack/src/temporary-patch.ts`, with its tests in `cstack/test/temporary-patch.test.ts` and `cstack/test/marker-warning.test.ts`. The commands `unit-break`, `unit-commit`, `publish`, `audit`, `measure`, `next`, `plan-section`, `plan-status`, `unit-order` and `report-submit`, and `unit-test-command.ts`, call it. `cstack/src/manifest.ts` and `README.md` describe the new refusals. The plan file is `docs/plans/2026-12-05-141-share-the-temporary-patch-mechanism-of-cstack-unit-break.md`.

## Review

The independent review changed nothing and found no bug. The code review found one real bug, which is fixed: `plan section`, `unit order`, `next` and `report submit` failed with exit code 3 for a plan file name without a run folder, such as `_draft.md`. A new test covers it.

Judgment calls and follow-ups:

- `unit red`, `unit green` and `publish` check the markers without holding the commit lock. This cannot happen in a normal run, because the units run one after the other. It is a follow-up.
- If the system gives the process id of a dead run to another program, the marker counts as running until a person deletes its folder. The message says how.
- A writer killed before the rename leaves a harmless `<name>.<pid>.tmp` folder in the run folder.
- `unit break` now reads the HEAD commit after the patch is removed. The result is the same, because the lock is held.
- There is an import cycle between `temporary-patch.ts` and `unit-test-command.ts`. It is safe, because both are used only when a function is called.

`npm run typecheck` and the full `npm test` pass (113 files, 2057 tests).

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

- The implementer prompt (`cstack/skills/resolve-issue/agents/implementer.md`, line 52) tells the implementer to report stuck when `cstack unit break` exits with 6 or names `break-pending`. After this ticket, `cstack unit red`, `unit green` and `unit commit` can also refuse because of a marker, and the prompt does not name them. Should a follow-up ticket make the prompt cover these refusals? For: the maintainer.
- `cstack unit red`, `unit green` and `publish` remove a marker whose files are back without holding the unit-commit lock. If one of them runs in the same worktree at the moment a `cstack unit break` starts, it can delete the new marker of that break while its patch is on the files. Should a follow-up ticket make that removal safe, for example by renaming the marker aside and checking its process id again before deleting it? For: the maintainer.

Fixes #141
````

## Documentation

- Comment on the ticket #141: https://github.com/gambitl/claude-code-stack/issues/141
- Comment on the dependent ticket #143: https://github.com/gambitl/claude-code-stack/issues/143
- Comment on the dependent ticket #144: https://github.com/gambitl/claude-code-stack/issues/144
- `README.md`, the paragraphs of the five refusing commands and the warning bullet (unit 10).
- `cstack/src/manifest.ts`, the exit codes of `unit red`, `unit green` and `unit break` (units 4 and 5).
- `docs/projects/protect-the-verification-loop.md`, decision 3 of section 9, one added passage (commit 4a5c602).
- No ADR: the plan says the specification decides the rules.

## Executor notes

- Unit 9: the first version made `measure.test.ts` fail, because `runFolder` throws for a plan name with wildcard characters. The implementer fixed it in a second commit (5f40736) after the first `cstack unit commit`.
- `cstack unit red` appends a note to the plan file for cases that already passed (units 5, 7). The implementers left these notes uncommitted, so the plan file was modified when each unit ended.
- During the review I stashed `cstack/src/commands` for a moment to show the red run of the fix, then applied and dropped my own entry by its tag. A temporary commit would have been safer.
- Unit 10 (README) was not checked against the code of the earlier units, and no full `npm test` ran in the build phase.

## Hand-off log

- 2026-12-05 (executor, build): moved the ticket #141 to "in progress" with cstack tracker move.
- 2026-12-05 (executor, build): built units 1 to 10 with one implementer each, none stuck. Commits: 4c4bcc1, 99be348, aba19a1, 84408bc, 43a9756, 9e0dc3f, fec76cb, 5f40736, f4865d7, 7332a7f, 62291c7.
- 2026-12-05 (executor, review to ready): reviewed with four reviewers and fixed one bug (warning for a plan name without a run folder). The independent review changed nothing. Rebased onto origin/main, which had moved by three docs commits, and the tests passed. Documented in #141, #143 and #144, and in the specification page. Pull request drafted.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

**1. When a marker remains but its files are back and its process has ended, the five refusing commands remove it, say so in one line, and go on.** I agree, with one limit: only from the worktree that wrote the marker. The run folder is shared by every worktree. A command run from `main` would compare the files of `main`, which never had the patch, and could call them "back" while the patch is still on the ticket's worktree. Without this removal, the refusal of `cstack unit commit` would lead nowhere, because it tells you to run `cstack unit break` again to remove the marker. My recommendation: yes, and only when the command runs in the worktree recorded in the marker.

**2. The commands that do not work on a run stay silent: `doctor`, `guide`, `version`, `skills install` and the `tracker` commands.** The ticket says every other command warns. These commands have no plan, so each one would need an extra git call only to look for a run. My recommendation: yes, only the commands that work on a run warn.

**3. While the process that wrote a marker still runs, the commands refuse with "wait for process <pid>", and nobody removes the marker.** I agree, with one addition. A process id can belong to another program after a reboot or a `kill -9`. The command would then ask you to wait forever. My recommendation: yes, and the message also tells a person how to check that process and how to put the files back.

**I will do this unless you say no.**

- The new marker refusals exit with 1, which already means "refused" for every command. Only `cstack unit break` keeps 6, for its own round trip that fails. So the manifest gets no new exit code. That matters, because a ticket of the same epic that runs in parallel (#145) changes the manifest too. (accepted by default, 2026-12-05)
- Every marker message names the marker folder. It ends with how a person removes it once the files are right. Otherwise, someone who put the files back by hand and then kept editing is refused forever. (accepted by default, 2026-12-05)
- I leave the implementer prompt out of this ticket, and I write the follow-up ticket text in the briefing. Once this merges, `cstack unit red` and `unit green` can refuse because of a marker, and the prompt only says "report stuck" for `cstack unit break`. (accepted by default, 2026-12-05)

**I checked it myself.**

- `cstack unit red` and `unit green` take only the plan-file lock, and `cstack publish` takes no lock. So they can meet the marker of a break that is still running.
- The plan file is invalid right now. Lines 162 to 239 repeat the sections "Negative criteria", "Dependencies" and "Code mapping", and `cstack plan section` exits with 3. I will remove that copy before the plan.

**Good to know.**

- Only SIGINT and SIGTERM put the files back. A closed terminal (SIGHUP) or a `kill -9` leaves the patch, and then the marker is the only protection.

#### Details

Blocking question 1 (blocking, needs the user, it changes scope item 6). The draft recommendation stands, with one limit added. The run folder is `<common git folder>/cstack/runs/<plan name>` (`cstack/src/run-state.ts`, line 94), so a command from any worktree that names the same plan sees the same markers. Fingerprints are computed against the caller's root, as `differingFiles` does (`cstack/src/unit-break.ts`, line 83). If the caller is `main` or another worktree, its files were never patched and match the "before" fingerprints. An automatic removal from there would delete the only record of a patch that is still on the ticket's worktree. So the removal, and the "files are back" verdict itself, only happen when the caller's root equals the root recorded in `marker.json`. From another worktree, a refusing command refuses and a warning command warns, both naming the recorded worktree. The removal also keeps `cstack unit break` working as its tests expect (`cstack/test/unit-break.test.ts`, lines 607 to 618), and it keeps the advice of `cstack unit commit` true: that advice sends the user to `cstack unit break` to remove the marker (`cstack/src/commands/unit-commit.ts`, line 107). If the user says no, scope item 6 applies as written: `cstack unit break` must keep its own special case for its unit, and the advice of `cstack unit commit` must change. For the test at lines 607 to 618, the marker holds only `{}`, so it has no fingerprints and no `files` list. The plan must say how such a break marker is judged. The simplest choice is today's comparison of the unit files with the saved passing run, which the test expects.

Blocking question 2 (blocking, needs the user, it changes scope item 7). The draft recommendation stands. The CTO review block of the ticket only requires a warning from the commands that are used to look at a run that stopped, and `doctor`, `guide`, `version`, `skills install` and the `tracker` commands are not among them. I rejected a check in `cstack/src/cli.ts`, because it would read git before the arguments are checked (`cstack/test/manifest-implemented.test.ts`, line 47). If nobody decides, scope item 7 asks for a git call in eight more commands.

Blocking question 3 (blocking, needs the user; the code reading that motivates it was tested and holds). I checked the evidence of the draft. `cstack unit red` and `unit green` take only `plan-file.lock` (`cstack/src/unit-test-runs.ts`, line 126). `cstack publish` takes no lock. Only `cstack unit break` (`cstack/src/commands/unit-break.ts`, line 268) and `cstack unit commit` (`cstack/src/commands/unit-commit.ts`, line 244) take the unit-commit lock. The draft recommendation stands, with one addition. The liveness check can only be `process.kill(pid, 0)`, as the lock does (`cstack/src/commit-lock.ts`, line 72). After a reboot or a `kill -9`, the same id can belong to another program, and macOS reuses ids within hours on a busy machine. The "wait" refusal would then never end. I rejected a check of the process name with `ps`, because it adds an outside program to every command and to the tests. I also rejected recording a start time, because Node cannot read the start time of another process. So the message tells a person to check the process with `ps -p <pid>`, and it gives the usual way to put the files back when that process is not cstack. If nobody decides, a stale process id blocks the five commands until someone deletes the folder by hand without guidance.

Exit code of the new refusals (non-blocking, the work is correct either way). Exit code 1 already means "refused" (`cstack/src/manifest.ts`, line 6), and the manifest entry of `cstack unit commit` already gives 1 for any refusal. `cstack publish` reports the marker as one more broken rule, so it cannot use a separate code anyway. Keeping 1 avoids a new manifest field, while #145 also changes `cstack/src/manifest.ts`. I rejected reusing 6 for every refusing command. That would change the exit codes of four commands, which is part of their public interface. Code 6 stays the code of a `cstack unit break` whose own round trip leaves files not back.

The way out of a marker (non-blocking). The "before" fingerprints are strict. A person who put the files back by hand and then edited them can never match them again. The same trap exists today for `cstack unit break` against the saved passing run. Every marker message therefore names the marker folder and ends with one sentence for a person. That sentence says that once the files are as they should be, you remove the folder. The implementer prompt must forbid an agent to do this itself, which leads to the next item.

The implementer prompt (non-blocking for this ticket, draft question 4). I agree to leave `cstack/skills/resolve-issue/agents/implementer.md` out of this ticket, because its layer is `skill`. I disagree with "later" without a date. The prompt only says "report stuck" on a marker when `cstack unit break` refuses (line 52). After this ticket, `cstack unit red`, `unit green` and `unit commit` can refuse because of a marker of another unit. An implementer that is not told may change code or delete the marker. The briefing after the build will carry the full text of a follow-up ticket for the user to file. That text says: "When any cstack command names a folder that ends with `-pending`, report stuck at once, quote the message, never commit, and never delete that folder." `cstack/test/prompts.test.ts` (line 143) checks this prompt line, so the follow-up must update that test too.

The plan file itself (checked). `cstack plan section "Code mapping"` on this file exits with 3. It reports that line 162 holds a level-2 heading that is not a section, and that "Negative criteria", "Dependencies" and "Code mapping" are repeated at lines 180, 187 and 191. Lines 162 to 239 are a copy of lines 84 to 160, with the level-2 heading "Decisions already taken upstream". The copy must go before `cstack next --done` reads this file.

Signals (good to know). `runTests` listens to SIGINT and SIGTERM only (`cstack/src/test-run.ts`, lines 158 and 159), and no code in `cstack/src` handles SIGHUP. When a terminal closes, or a process gets `kill -9`, the patch stays on disk, and only the marker tells the next command. The acceptance case about a stopped process should send SIGTERM, as the existing tests at `cstack/test/unit-break.test.ts` lines 620 to 644 do. Adding SIGHUP to `runTests` would be a small change, but it also changes `cstack unit red` and `unit green`, so it stays out of this ticket unless the user asks.

Locked decisions I did not reopen: upstream decision 3 and its precision in the CTO review block of the ticket, ADR-SIC-B on where the run state lives, ADR-SIC-H on how a command ends, and the WHY comments listed in the code mapping. A separate format version for `marker.json` is not needed: ADR-SIC-B versions the plan file and `state.json` only, and the draft already handles a marker written by cstack 0.4.1. I checked security, data model lock-in, scale, operations and cost, and found nothing beyond the points above. A scan of `units/*/` for folders that end with `-pending` costs nothing at the size of a run.

**Added after the plan was drafted**

Of the four new choices, two hold as they are and two need a small change. I need no new answer from you.

**I will do this unless you say no.**

- `cstack unit break` keeps today's ending only for the text that its test fixes: the marker of its own unit whose files differ. Its other marker refusals also get the sentence that you may delete the folder. Without it, a marker whose process id now belongs to another program blocks `cstack unit break` with no way out in its own message. Putting the files back does not help, because cstack still sees that process as running. (accepted by default at the approval of the plan, 2026-12-05)
- The marker is built in a temporary folder whose name does not end with `-pending`, and it is renamed into place before the patch goes on. Writing `marker.json` first still leaves a short moment where the folder exists without it. A `cstack unit green` in the same worktree would count that folder as finished and delete it, possibly while the patch is on the files. The rename closes that gap and costs nothing. (accepted by default at the approval of the plan, 2026-12-05)

**I checked it myself.**

- The new fields of `marker.json` do not break the test of the marker, because it compares with `toMatchObject`. The test with a `marker.json` of `{}` still gets today's "removed its marker" line under the new rules.
- For a break, the words that come from the place of the marker give exactly today's texts. The fingerprints before the patch equal the saved passing run, because the break refuses to start otherwise.
- The ticket that adds the hook (#145) adds one new entry to `cstack/src/manifest.ts` and changes no existing exit code. So the three changed lines should merge without a conflict.

**Good to know.**

- The "another worktree" check compares two paths, so both must be resolved with `realpathSync`, as `locatePlan` does. On macOS a test folder under `/var` becomes `/private/var`, so a test that writes `root` unresolved gets "another worktree".

#### Details

The ending of a refusal by `cstack unit break` (non-blocking, the work is correct either way, but one case of the message leads nowhere). The plan narrows the item accepted by default, "every marker message ends by telling a person that they may delete that folder", for `cstack unit break` only. The ticket forces that narrowing for one text only. The case at `cstack/test/unit-break.test.ts` line 599 checks with `toBe` the refusal for a marker of the unit's own break whose file differs. That text ends with "Then run this command again. Nothing was applied." (line 601), and the ticket says that this test file passes without change. The other states have no text today, so nothing forces their ending. They are a marker of another unit, a marker of another worktree, and a marker whose process still runs. The last one is a dead end. `markerState` checks the process before the files (the decision on `markerState` in `## Decisions`). So when another program got the process id of the marker after a reboot or a `kill -9`, the state stays "running", even after the person puts the files back. The running text says to put the files back. But only deleting the folder ends the refusal, and only the closing of the other commands says so. My proposal: `refuseForMarkers` takes the closing as a function of the marker and its state, or two closings. `cstack unit break` uses ` Then run this command again. Nothing was applied.` for a break marker of its own unit whose files are not back, and ` When the files are right, you may delete the folder <m> yourself. Then run this command again. Nothing was applied.` for every other marker. Unit 2 then needs one more case, for a running marker refused by `cstack unit break`. I rejected adding "then delete the folder" inside the running text itself, because the other commands would then say it twice. I rejected keeping the plan as it is, because the dead end is real, though only inside `cstack unit break`: the other four refusing commands give the way out. If nobody decides, the executor applies the proposal. The text of exit code 6 (`notBackText`, `cstack/src/unit-break.ts`, line 88) says that `cstack unit commit <n>` and `cstack unit break <n>` refuse the unit. After this ticket, `cstack unit red`, `unit green` and `publish` refuse too, for every unit. The text stays word for word as the ticket asks. It is incomplete but not false, and the README of unit 10 gives the full list.

Building the marker in a temporary folder (non-blocking, a narrow race with a bad outcome). The plan writes `marker.json` first, so that a running writer is visible by its process id. But `writeFileAtomic` creates the folder before it writes the file (`cstack/src/run-state.ts`, line 104), so for a moment the marker folder exists without `marker.json`. The plan counts such a folder as a marker whose files are back, and `refuseForMarkers` deletes those. `cstack unit red`, `unit green` and `publish` take no unit-commit lock, so they can run in the same worktree during a break, as blocking question 3 found. In the bad order, `cstack unit green` sees the folder without `marker.json` and deletes it. The writer then writes the copies and `break.patch`, whose `mkdirSync` calls create the folder again without `marker.json`, and applies the patch. The next refusing command deletes that folder during the test run. The `finally` block then fails on a missing `break.patch`, and the files stay patched with no marker and no copy. The window is microseconds wide, but this is the exact failure the marker exists to prevent. My proposal: the writer builds the marker in `<parent>/<name>.<pid>.tmp`, a name that does not end with `-pending`, so `markersOfRun` skips it. It writes `marker.json`, the copies and `break.patch` there, then renames the folder to `<name>` with `renameSync`, and only then applies the patch. A folder rename is atomic on one file system, and the temporary folder sits next to its target. A `-pending` folder then always holds `marker.json`, and the rule "a folder without `marker.json` counts as back" keeps its meaning for the leftovers of cstack 0.4.1, whose writer wrote `marker.json` last. A temporary folder left by a `kill -9` holds no applied patch, so it is harmless. I rejected a check by the writer that `marker.json` still exists right before it applies, because that check is itself racy. The case of unit 3 "writes marker.json with the process, the worktree and the fingerprints before it applies the patch" stays true. If nobody decides, the executor applies the proposal, and the WHY comment of the writer gives this reason.

The existing tests of `cstack unit break` under the new rules (checked by reading). The case at line 573 compares `marker.json` with `toMatchObject` (line 582), so `pid`, `root` and `fingerprints` pass. The case at lines 607 to 618 writes `{}` with no `files` folder. With no `pid` it counts as ended, with no `root` as this worktree, and with no `fingerprints` it is checked against its copies, of which there are none, so it is back. The text of a back break marker in `## Decisions` equals the text that line 614 expects. The case at line 587 kills the child with SIGKILL, so its process has ended. Its fingerprints show that `src/a.ts` differs, and the not-back text with today's closing equals the text of lines 600 and 601. The two SIGTERM cases expect `stoppedBack` and `notBackText`, which the plan passes as the words of `cstack unit break`.

The words that come from the place of a marker (checked, they hold). For a marker at `units/<n>/break-pending`, the plan says "differ from its saved passing run", while the comparison now uses the fingerprints taken before the patch. These are the same, because `beforeApply` keeps today's refusal when the files of the unit differ from the saved passing run (`cstack/src/commands/unit-break.ts`, lines 212 to 216). For a 0.4.1 marker, the copies in `files` were taken under the same check. Every marker keeps its patch as `break.patch` (decision on `runTemporaryPatch`), so the advice of the publish marker of #144 will name a file called `break.patch`. That reads oddly but is harmless, and one name keeps the 0.4.1 markers readable.

The three manifest entries and #145 (checked). The body of #145 adds one entry, `cstack hook pre-tool-use`, and changes no existing exit code. This plan changes the strings at `cstack/src/manifest.ts` lines 158, 173 and 188. Git merges those unless #145 inserts its entry right next to one of them, and then the update-branch phase resolves two independent strings. No test, guide or skill quotes the words "an earlier break did not finish": only `cstack/src/manifest.ts` line 188 holds them. `cstack/test/manifest.test.ts` (line 176) only checks that each meaning is not empty.

Paths of worktrees (good to know). `locatePlan` resolves the root with `realpathSync` (`cstack/src/plan/locate.ts`, line 48), and `readMoments` does the same for `cstack audit` and `cstack measure` (`cstack/src/measure/moments.ts`, line 78). So in production both sides of the comparison of `root` are real paths. The tests of unit 1 and unit 2 build `marker.json` by hand. On macOS, `tmpdir()` gives a path under `/var` that resolves to `/private/var`, so those tests must write the resolved path, or the state comes out as another worktree.

Locked decisions I did not reopen: the answers to blocking questions 1, 2 and 3, the items accepted by default other than the narrowing above, upstream decision 3, ADR-SIC-B and ADR-SIC-H. I checked security, data model lock-in, scale, operations and cost for the new choices, and found nothing.

### Open questions and answers

1. Blocking question 1. Recommended answer: yes, the five refusing commands remove a marker whose files are back and whose process has ended, say so in one line, and go on. The advice added the limit to the worktree that the marker records. The user said yes on 2026-12-05.
2. Blocking question 2. Recommended answer: yes, only `next`, `audit`, `measure`, `plan status`, `plan section`, `unit order` and `report submit` warn. The user said yes on 2026-12-05.
3. Blocking question 3. Recommended answer: the marker records the process id and the worktree root of its writer. While that process runs, the refusing commands refuse with an advice to wait, and the other commands warn with the same words. Nobody removes that marker. Evidence: `cstack unit red` and `cstack unit green` take only `plan-file.lock` (`cstack/src/unit-test-runs.ts`, line 126), and `cstack publish` takes no lock at all. Only `cstack unit break` (line 268) and `cstack unit commit` (line 244) take the unit-commit lock. The advice added that the message tells how to check the process and how to put the files back. The user said yes on 2026-12-05.
4. Non-blocking. The implementer prompt (`cstack/skills/resolve-issue/agents/implementer.md`, line 52) tells the implementer to report stuck when `cstack unit break` exits with 6 or names `break-pending`. After this ticket, `cstack unit red`, `unit green` and `unit commit` can also refuse because of a marker, and the prompt does not name them. The prompt is outside the layers of this ticket (`cli` and `tests`). Recommended answer: leave the prompt as it is in this ticket, and write the text of a follow-up ticket in the briefing at the end. Accepted by default on 2026-12-05. Open, not needed for this ticket.

### Architecture options
