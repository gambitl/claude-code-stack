# Plan: #186 — V2-8: Run the test that owns a changed snapshot in the check of the old tests

Format: cstack-plan/2
Written by: cstack 0.5.0
Date: 2026-12-07
Ticket: https://github.com/gambitl/claude-code-stack/issues/186
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/protect-the-verification-loop.md`), ADRs in `docs/decisions/`
Branch: gambitl/snapshot-owner-test
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-08T07:47:45+01:00
Ready for review at: 2026-12-08T08:32:39+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** When a branch changes a snapshot file, the check of the old tests puts the old snapshot back and runs the test file that owns it. Today a changed snapshot escapes the check.

- **What the title means**: A snapshot is a file that holds the expected output of a test. Vitest and Jest keep the snapshots of `foo.test.ts` in `__snapshots__/foo.test.ts.snap`, in the folder of the test file. "The test that owns a snapshot" is that test file. "The check of the old tests" is the step that #144 added to `cstack publish`. Before the push, it runs the old version of each test that the branch changed, on the final code.
- **Why we are doing it**: A branch can make a test pass by changing its snapshot instead of its code. For example, `vitest -u` rewrites every snapshot that no longer matches, without asking. The check already puts the old snapshot back, but it runs only the test files that changed. A snapshot file holds no test case, so its own run gives no case and never blocks. The same is true of a fixture, which is a data file that a test reads.
- **For the user**: A snapshot that was rewritten to hide a change of behaviour shows up before the pull request opens, just like a weakened test.

**Goal.** This ticket makes the check run the owning test file of each changed snapshot, with the old snapshot in place. It also names in ADR-PVL-C the limit that stays for fixtures.

### Where things are today (read first)

The line numbers below come from the branch of #144. Read the files again on `main` after #144 merges.

* **The listing**: `listOldTests` in `cstack/src/publish/old-tests.ts` (line 58) builds the two groups of old tests. The first group (lines 64 to 68) holds each changed or deleted file that `isTestFile` accepts and that exists on the target branch. The second group (lines 70 to 88) holds the test files of the unit commits.
* **What counts as a test file**: `isTestFile` in `cstack/src/unit-files.ts` (line 10). A path under a folder such as `__snapshots__` or `fixtures` counts (line 6). So a changed `.snap` file is in a group, and it runs on its own.
* **A run with no case**: the verdict treats a run with no case as a helper or a fixture, and that run never blocks (`cstack/src/publish/old-test-verdict.ts`). The plan of #144 checked what vitest writes for such a file. See "What vitest writes" in `docs/plans/2026-12-07-144-run-the-old-tests-on-the-new-code-before-the-push.md`.
* **One round trip per file**: all the old versions of one group go back together, and then one file runs. ADR-PVL-C explains this under "Two ways to run several test runs". So the old snapshot is already in place when another file of the same group runs.
* **When the test file changed too**: the test file is then in the group, and it already runs with the old snapshot. Only a snapshot that changed without its test file escapes.
* **The decision record**: `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`. Its consequences do not name snapshots or fixtures.

### Scope

1. In both groups, when a listed file is `<folder>/__snapshots__/<name>.snap` and `<folder>/<name>` is a test file at `HEAD`, run `<folder>/<name>` with the old snapshot in place, instead of the snapshot file. When that test file is already in the same group, run it once.
2. Make sure that this run cannot write the snapshot file. Outside a CI environment, vitest writes a snapshot that is missing. The old snapshot file would then change during the check, and the files would not be back afterwards. Setting `CI=true` for that run is one way to prevent it. Check what the per-file command of the settings allows.
3. The messages and `publish.json` say that the test file ran because its snapshot changed, so the user knows where to look.
4. A declaration of a case of the owning test file counts, as for any other old test. A failing case that the approved plan does not declare blocks the push.
5. When `<folder>/<name>` does not exist at `HEAD`, keep the behaviour of today.
6. In ADR-PVL-C, add the rule for snapshots to the decision. Add a consequence for fixtures: no convention ties a fixture to the test that reads it, so a fixture that changed without its test file still escapes the check.

### Acceptance (TDD)

* The test file of the listing (`cstack/test/old-tests.test.ts`): write first a branch that changes only `__snapshots__/a.test.ts.snap`. See that the listing does not hold `a.test.ts` today, then see it there.
* The test file of `cstack publish`: a branch changes a snapshot so that the new output of the code passes. With the old snapshot back, a case of the owning test fails, and the push is refused with the name of that case.
* The same file: the same case, declared in the approved plan, does not block.
* The same file: the snapshot file is back with the same fingerprint after the check.
* When the branch changes both the test file and its snapshot, the test file runs once per version, as today.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: S** · Blocked by: #144 · Feeds: none

### Decisions already taken upstream

These decisions come from the epic #137 (https://github.com/gambitl/claude-code-stack/issues/137) and from its specification `docs/projects/protect-the-verification-loop.md`.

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

**ADRs named by the epic.**

- ADR-PVL-A explains how `cstack` checks a test that changed after its red step. It is accepted, in `docs/decisions/ADR-PVL-A-how-cstack-checks-a-changed-test.md`.
- ADR-PVL-B explains which guard does what, and the limit of the hook. It is accepted, in `docs/decisions/ADR-PVL-B-which-guard-does-what.md`.
- ADR-PVL-C explains which versions of the tests the publish step runs, and when a declaration counts. It is accepted, in `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`. This ticket changes it.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. The test file of `cstack publish`: a branch changes a snapshot so that the new output of the code passes. With the old snapshot back, a case of the owning test fails, and the push is refused with the name of that case.

## Dependencies

clear

## Code mapping

All line numbers below were read on `main` at commit `b38edef`, after #144 merged.

**The listing.** `listOldTests(root, targetBranch)` in `cstack/src/publish/old-tests.ts` (line 58) returns `{ target, units }`, two lists of `OldTestFile` (line 19). Each entry holds `file`, `version` (the words that name the version), `from`, `units`, `atHead` and `patch`. The first group (lines 64 to 68) keeps each path that `git diff-tree --diff-filter=MDT <merge base> HEAD` shows, that `isTestFile(f, "")` accepts and that exists at the merge base. The second group (lines 70 to 88) keeps each test file of a unit commit that a later commit that is not a merge changed. `isTestFile` (`cstack/src/unit-files.ts`, line 10) accepts any path under a folder named `__snapshots__` (line 6), so a changed `.snap` file is an entry of its own today. The listing uses `has(root, "HEAD:<path>")` (line 48) to know whether a file exists at `HEAD`.

**The run loop.** `checkOldTests` (line 121) walks the two groups (line 149). For each entry it applies the patch of the whole group, runs `file.file` with the per-file command through `runTemporaryPatch` (line 156), and takes the patch off. So every old version of a group is in place while any file of that group runs, and the old snapshot is already back when its test file runs in the same group. `watched` (line 152) holds every file of the group, so a file that differs after the run gives the result "not back", exit code 5 and a kept marker (line 175). The run gives `record.runs` (line 193), which goes into `publish.json` as `oldTests`, and `failures` (line 194), which the verdict judges. Two messages name the file: "the old version of <file> could not run" (line 185) and the last line, "the old tests ran on <n> file(s)" (line 216), where `<n>` counts the listed entries.

**The verdict.** `cstack/src/publish/old-test-verdict.ts` is pure. `judgeFailures` (line 70) matches approved declarations only when `run.version` equals the words `the version on the target branch` (lines 67 and 86), and only on `run.file` and the case name (line 85). So a run of the owning test file keeps its declarations working as long as its `file` is the test file and its `version` keeps the words of its group. `refusalText` (line 115) and `pullRequestSection` (line 127) build each line as `` - `<file>`: <case>, in <version>... ``. `caseWords` (line 62) gives the first part.

**The record and the audit.** `OldTestsRecord.runs` in `cstack/src/run-state.ts` (line 58) has the fields `file`, `version`, `cases`, `rerun`, `failedTwice` and `unstable`. `oldTestLines` in `cstack/src/audit/old-tests.ts` (line 26) prints one line per run, `publish: old test <file> in <version>: <n> case(s)`. Ticket #185, which runs at the same time, makes `cstack publish` print these lines too.

**How a test run gets its environment.** `runTests` in `cstack/src/test-run.ts` (line 111) spawns `/bin/sh -c <script>` with no `env` option (line 131), so the test command inherits the environment of `cstack`. `runTemporaryPatch` (`cstack/src/temporary-patch.ts`, line 226) passes `o.test` to `runTests` (line 267). Its other callers are `cstack unit break` and the check of a changed test in `cstack unit green`. The other callers of `runTests` are `unit-red.ts` (line 41), `unit-green.ts` (line 141), `changed-test.ts` (line 129) and the whole-suite run of `publish.ts` (line 223).

**What vitest does with a snapshot, tested on 2026-12-07.** I ran the per-file command of `.cstack/settings.json` with this repository's vitest 5.1.0 on a scratch repository outside the worktree, with a test file of two snapshot cases. These are the results.

- An old snapshot whose value differs from the new output: the case fails with "Snapshot `a > first 1` mismatched", exit code 1, and the file does not change. This is the same with and without `CI=true`.
- An old snapshot that lacks the entry of a case: without `CI`, vitest writes the entry, the case passes, and the file changes. With `CI=true`, the case fails and the file does not change.
- No snapshot file at all: without `CI`, vitest writes the whole file. With `CI=true`, every snapshot case fails and no file is written.
- Entries in another order than vitest's sorted order: without `CI`, vitest rewrites the file even when every case passes. With `CI=true`, the file does not change.
- An entry that no case uses, which vitest calls obsolete: without `CI`, the run passes and reports "1 obsolete". With `CI=true`, the report holds one more failed case named after the file, `test/a.test.ts`, with the message "Obsolete snapshots found when no snapshot update is expected". When the obsolete entry is also out of order, vitest rewrites the file in both modes.
- The snapshot file itself, which is what the check runs today: vitest finds no test file in it, prints "No test files found, exiting with code 1", and writes a report with no case. The check reads that report as a run without a failing case, so a changed snapshot passes the check without any test. I ran this on 2026-12-08 on the same scratch repository.

Vitest picks its mode from `process.env.UPDATE_SNAPSHOT` first and from `isCI` second. The `isCI` value of the package `std-env` is true when the variable `CI` holds any value that is not empty. In this Claude Code session, `isCI` is false, so a check that `cstack publish` runs here writes a missing snapshot. GitHub Actions sets `CI=true`, so the tests of this repository run with `isCI` true there.

**Tests.** `cstack/test/old-tests.test.ts` (143 lines) builds small repositories with `makeRepo()` and a `commit()` helper that adds a `Cstack-Unit` trailer, and loads the module with a dynamic `import()`. `cstack/test/publish.test.ts` has the block "cstack publish runs the old tests before the push" (line 1118). It uses `makePublishEnv()` from `cstack/test/helpers/publish-env.ts`, whose fake runner (line 49) reads lines `case <name>: <path> holds <text>` and `flaky <name>` from the test file it gets, writes a JUnit report and logs each file it ran. Its log gives `env.runner.log()`. `withCommands(env, file)` commits other test commands, for example a command that changes a file during the run (line 1265). The publish tests call `publish()` in the same process, so a test run inherits `process.env` of the vitest worker.

**Patterns to follow.** A run decision that is pure goes into a small function that the test can call. Messages start with `cstack publish: ` and name a file in backticks. A new optional field of `publish.json` keeps older records readable, as `oldTests` did.

**Entry points.** `listOldTests` for the listing, the loop of `checkOldTests` for the run, `runTests` and `runTemporaryPatch` for the environment of a run, and the three text builders of the verdict for the messages.

**Risks.**

- `cstack/src/publish/old-tests.ts` changed six times during #144, and `cstack/test/publish.test.ts` changes with it most often. #185 adds cases to the same block of `publish.test.ts` and prints the lines of `oldTestLines`, so the update of the branch may meet a conflict there.
- `runTests` has five callers. A new option must be optional, so that the other callers do not change.
- A test of `CI` must not depend on the environment of the machine. GitHub Actions sets `CI=true`, so a test that needs `CI` empty must set it itself.
- A test file and its snapshot can come from different versions in the second group, for example when a review fix added the entry of a case that a unit wrote. Then a case of the owning test file can fail on a missing entry. With `CI=true` that is a failing case that the user sees, never a silent write.

**Governing decisions.** ADR-PVL-C (`docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`) fixes the two groups, the declarations that count, and one round trip per file run. Its "Consequences" do not name snapshots or fixtures yet. The `WHY:` comment of `checkOldTests` (line 117) names ADR-PVL-C. Upstream decision 2 says that the publish step runs only the test files concerned, with the per-file test command. Upstream decision 16 says what this ticket builds. ADR-PVL-A and ADR-PVL-B do not govern the listing.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The first group of old tests keeps a changed path that `isTestFile` accepts and that exists at the merge base. Source: `cstack/src/publish/old-tests.ts`, line 65: "for (const file of changed.filter((f) => isTestFile(f, "") && has(root, `${base}:${f}`))) {"
- A path under a folder named `__snapshots__` counts as a test file, so a changed snapshot is an entry of its own today. Source: `cstack/src/unit-files.ts`, line 6: "const TEST_FOLDERS = new Set(["test", "tests", "__tests__", "fixtures", "spec", "specs", "__mocks__", "__snapshots__", "testdata"]);"
- Every run of a group applies the old versions of the whole group. Source: `cstack/src/publish/old-tests.ts`, line 150: "const patch = Buffer.concat(group.map((f) => f.patch));"
- Each entry of a group runs its own `file` with the per-file command. Source: `cstack/src/publish/old-tests.ts`, line 163: "test: { script: testScript(commands, file.file), testFile: file.file, timeoutMs: DEFAULT_TEST_TIMEOUT_MS, report: true },"
- Every file of the group is watched, so a file that changed during a run stops the check. Source: `cstack/src/publish/old-tests.ts`, line 152: "const watched = group.map((f) => f.file);"
- The last line of a check that passes counts the listed entries. Source: `cstack/src/publish/old-tests.ts`, line 216: "io.stdout(`${PREFIX}the old tests ran on ${files.length} file(s), and none of them blocks the push.\n`);"
- Approved declarations count only for a run whose version words are those of the target branch. Source: `cstack/src/publish/old-test-verdict.ts`, line 86: "const onTarget = run.version === TARGET_WORDS ? approval.declarations.find(covers) : undefined;"
- A declaration covers a run when it names the file of the run. Source: `cstack/src/publish/old-test-verdict.ts`, line 85: "const covers = (d: { file: string; case?: string }) => d.file === run.file && (d.case === undefined || d.case === name);"
- A line of the refusal names the file, the case and the version words. Source: `cstack/src/publish/old-test-verdict.ts`, line 117: "const lines = verdict.blocking.map((b) => `- ${caseWords(b.file, b.case)}, in ${b.version}. ${ENDINGS[b.kind]}`);"
- A run of the record has no field that says why the file ran. Source: `cstack/src/run-state.ts`, line 58: "runs: { file: string; version: string; cases: number; rerun: boolean; failedTwice: string[]; unstable: string[] }[];"
- The audit prints one line per run with its file and its version words. Source: `cstack/src/audit/old-tests.ts`, line 26: "...runs.map((run) => `publish: old test ${caseName(run.file)} in ${run.version}: ${run.cases} case(s)${run.rerun ? ", run twice" : ""}`),"
- A test run inherits the environment of `cstack`, because the shell starts with no `env` option. Source: `cstack/src/test-run.ts`, line 131: "const child = spawn("/bin/sh", args, { cwd: root, detached: true, stdio: ["ignore", fd, fd] });"
- The round trip hands its test settings to `runTests`. Source: `cstack/src/temporary-patch.ts`, line 267: "run = await runTests(root, o.test.script, o.test.testFile, o.test.timeoutMs, { report: o.test.report, onSignal });"
- Vitest reads the variable `UPDATE_SNAPSHOT` before it looks at `CI`. Source: `cstack/node_modules/vitest/dist/chunks/index.Di8au7q4.js`, line 9015: "const UPDATE_SNAPSHOT = resolved.update || process.env.UPDATE_SNAPSHOT;"
- Without `UPDATE_SNAPSHOT`, vitest writes no snapshot when `isCI` is true, and writes new snapshots otherwise. Source: `cstack/node_modules/vitest/dist/chunks/index.Di8au7q4.js`, line 9019: "isCI && !UPDATE_SNAPSHOT ? "none" : UPDATE_SNAPSHOT ? "all" : "new","
- When vitest writes no snapshot, it fails a test file that has an obsolete snapshot entry. Source: `cstack/node_modules/vitest/dist/chunks/index.CZzC1gGg.js`, line 8342: "if (this.workerState.config.snapshotOptions.updateSnapshot === "none" && result.unchecked) {"
- The `isCI` of `std-env` is true when the variable `CI` holds any value that is not empty. Source: `cstack/node_modules/std-env/dist/index.mjs`, line 1: "L=/* #__PURE__ */(()=>!!E.CI||!1!==D.ci)()"
- The tests of `cstack publish` call the command in the same process, so a test run inherits the environment of the vitest worker. Source: `cstack/test/publish.test.ts`, line 17: "const code = await publish(["--plan", PLAN_PATH, ...args], io, env.deps);"
- The fake runner of the publish tests knows only two kinds of lines. Source: `cstack/test/helpers/publish-env.ts`, line 48: "// The runner reads lines `case <name>: <path> holds <text>` and `flaky <name>` from the test file it gets."
- The plan guide asks for a declaration only when a unit changes a behaviour that an existing test checks, and it says nothing about snapshots. Source: `cstack/guides/resolve-issue/plan.md`, line 37: "- **Existing tests.** When a unit changes a behaviour that an existing test checks, the plan declares each case of that test that changes on purpose."
- A `- Changes test:` line counts only when its test file is on the `- Files:` line of its unit. Source: `cstack/src/plan/read.ts`, line 529: "if (!unit.files.includes(file)) {"

## Decisions

- This ticket builds on #144, which is merged and released in `cstack` 0.5.0. The line numbers of the ticket come from the branch of #144, so read the files again on `main` before you plan. Read ADR-PVL-C and the briefing part of the plan of #144 (`docs/plans/2026-12-07-144-run-the-old-tests-on-the-new-code-before-the-push.md`), which describe the hole that this ticket closes. (2026-12-07, from the brief of the run)
- Check item 2 of the scope with the real test runner. Vitest writes a missing snapshot when it does not run in a CI environment. Find out how the per-file test command of `.cstack/settings.json` behaves, and how the check can stop the run from writing the old snapshot file. Write what you find into `## Facts`, with its source. (2026-12-07, from the brief of the run)
- Five tickets run at the same time in Orca, each in its own worktree. #185 changes what `cstack publish` prints and the guide `publish.md`. #163 changes `cstack/src/commands/next.ts`, `cstack/src/phases.ts` and the guide `questions.md`. #190 changes the guide `coordinator-questions.md`. #148 runs the eval cases and changes no code. Do not change their files. This ticket changes the listing in `cstack/src/publish/old-tests.ts` and ADR-PVL-C. (2026-12-07, from the brief of the run)
- #167 and #176 wait for the next wave, because they also change `cstack/src/commands/publish.ts`. Several tickets of this wave may change `README.md` or a specification page. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-07, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-07, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-07, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree, and run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-07, from the brief of the run)
- This run uses the installed `cstack` 0.5.0 and its skills. Follow the installed skill and the guides that `cstack next` prints. Every helper starts as a Claude Code sub-agent, and the units run one after the other. The plan file is in format `cstack-plan/2`. (2026-12-07, from the brief of the run)
- A hook of the plugin guards this run. It refuses `git stash`, `git commit --amend`, `git clean`, `git restore .`, `git checkout .` and `git reset --hard` for everyone. It refuses `git push` except for the executor, and `git add` and `git commit` for the implementers. It refuses any direct change to the run records under `<git dir>/cstack`. When the hook itself fails, it asks the user. (2026-12-07, from the brief of the run)
- When a guard of `cstack` refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. The retrospective also lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. (2026-12-07, from the brief of the run)
- Never start an Orca worker for a helper. Nobody runs `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-07, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-07, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. (2026-12-07, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-07, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-07, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-07, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-07, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-07, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-07, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-07, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-07, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-07, from the brief of the run)
- Run one action per shell call when the action changes files or commits. A chain of several commits in one call makes the audit show them out of order. (2026-12-07, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-07, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says: the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop, as that guide says. Never answer a question yourself. (2026-12-07, from the brief of the run)
- An automatic message of Orca that says the coordinator stopped without answering is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-07, from the brief of the run)
- To tell the coordinator about a problem, the main conversation sends it with `orca orchestration ask`, with the `--from` value of Orca's preamble. (2026-12-07, from the brief of the run)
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
- The listing marks a snapshot entry with the test file that owns it. `OldTestFile` gets an optional field `owner`. It is set when the path of the entry is `<folder>/__snapshots__/<name>.snap`, `<folder>/<name>` exists at `HEAD`, and `isTestFile` accepts `<folder>/<name>`. A snapshot at the root of the repository, `__snapshots__/<name>.snap`, has the owner `<name>`. The entry keeps its `file`, `version`, `patch` and `atHead`, so the old snapshot still goes back with its group. (2026-12-07, assumption not asked)
- In each group, the check runs the owner in place of a snapshot entry that has one. When the owner has an entry of its own in the same group, the snapshot entry adds no run, and the owner runs once, as today. A snapshot entry without an owner runs on its own, as today. (2026-12-07, assumption not asked)
- The run of an owner uses the path of the test file as its file and the version words of the snapshot entry as its version. So an approved declaration of a case of the owner counts on the first group, exactly as for any other old test, and `judgeFailures` keeps its rules. (2026-12-07, assumption not asked)
- A run that a changed snapshot caused carries the path of that snapshot in a new optional field `snapshot`: in `record.runs` of `publish.json`, in the runs that the verdict judges, and in its blocking, declared and unstable cases. A run without it reads as before, so an older `publish.json` stays readable. (2026-12-07, assumption not asked)
- Every message about such a run names the snapshot with the words "with its snapshot `<snapshot path>` in <version words>" in place of "in <version words>". This covers the refusal, the section of the pull request body, the list of unstable cases, and the message that says a file could not run. (2026-12-07, assumption not asked)
- The last line of a check that passes counts the test runs, not the listed entries, so a snapshot whose owner already ran is not counted twice. (2026-12-07, assumption not asked)
- The tests of the publish command get a fake snapshot case: the fake runner reads a line `snapshot <name>: <path>`. It compares the text of `<path>` with the line `<name> = <text>` of `<folder>/__snapshots__/<file name>.snap`. When that line is missing and the variable `CI` is empty, it adds the line and passes the case, as vitest does. When that line is missing and `CI` is not empty, the case fails. (2026-12-07, assumption not asked)
- A test case that depends on the variable `CI` sets it itself with `vi.stubEnv("CI", "")` and restores it with `vi.unstubAllEnvs()`, so that it gives the same result on a machine where `CI` is set, such as GitHub Actions. (2026-12-07, assumption not asked)

- Every run whose group puts back the old snapshot of the file that runs gets `CI=true`. This covers a test file that runs because its snapshot changed, and a test file that changed together with its snapshot. Runs whose group puts back no snapshot of the file that runs keep the environment of today. This answers blocking question 1. (2026-12-08, the user, through the coordinator)
- The audit line of a run that a changed snapshot caused names that snapshot, as `publish: old test <test file> with its snapshot <snapshot path> in <version words>: <n> case(s)`. This changes `cstack/src/audit/old-tests.ts` and its test. (2026-12-08, the user, through the coordinator)
- The paragraph of `cstack publish` in `README.md` gets sentences about a changed snapshot and one sentence about the limit for fixtures. (2026-12-08, the user, through the coordinator)
- The check does not touch the variable `UPDATE_SNAPSHOT`. ADR-PVL-C names this limit: a machine that sets it can still make vitest write, and the round trip then stops with exit code 5. (2026-12-08, the user, through the coordinator)
- The check passes `CI` only to the test process, through a new optional option of `runTests`. It never sets `CI` in the `process.env` of `cstack`. The other callers of `runTests` do not change. (2026-12-08, the user, through the coordinator)
- The guide `cstack/guides/resolve-issue/plan.md` gets one sentence: a unit that updates a snapshot changes the cases of the test file that owns it, so the plan declares those cases and puts that test file on the `- Files:` line of the unit. Run `check-wording.ts`, `skill-size.test.ts` and `e2e/chain.ts` on the sentence before the plan fixes it. (2026-12-08, the user, through the coordinator)
- ADR-PVL-C names three limits: fixtures, snapshots that a project keeps at a path of its own choice, and a test file and its snapshot that come from two different unit commits. (2026-12-08, the user, through the coordinator)
- The negative criterion of the ticket stays as it is, alone under `## Negative criteria`. (2026-12-08, the user, through the coordinator)
- A snapshot entry belongs to a test file by the naming rule of vitest and Jest: `<folder>/__snapshots__/<name>.snap` belongs to `<folder>/<name>`, and `__snapshots__/<name>.snap` at the root of the repository belongs to `<name>`. A new exported function `snapshotOwner(path)` in `cstack/src/publish/old-tests.ts` returns that path, or `undefined` for a path that does not follow the rule. Unit 1 builds it. (2026-12-08, plan)
- The listing sets the field `owner` of a snapshot entry only when `isTestFile(owner, "")` accepts the path that `snapshotOwner` gives and that path exists at `HEAD`. Otherwise the entry has no `owner`, and it runs on its own as today. Unit 1 builds it. (2026-12-08, plan)
- A new exported function `oldTestRuns(group)` in `cstack/src/publish/old-tests.ts` turns the entries of one group into the runs of that group, in the order of the entries. Each run has `file`, `version`, an optional `snapshot` and `ci`. An entry with an `owner` gives a run of the owner, with the version words of the entry and the path of the entry as `snapshot`. When the owner has an entry of its own in the same group, the snapshot entry gives no run. Every other entry gives a run of its own file, with no `snapshot`. Unit 1 builds it. (2026-12-08, plan)
- A run gets `ci: true` when its group holds an entry whose `snapshotOwner` is the file of the run. This uses the naming rule alone, so a test file that the branch deleted together with its snapshot also gets `CI=true`, because its group puts back its old snapshot. Every other run gets `ci: false`. Unit 1 builds the flag, and unit 5 passes it to the test command. (2026-12-08, plan)
- The check runs the runs that `oldTestRuns` gives, in place of the entries. The patch, `patchFiles` and `watched` of a group do not change, so the old snapshot goes back with its group and its fingerprint is still checked. Unit 3 builds it. (2026-12-08, plan)
- The verdict types `FileRun`, `BlockingCase`, `DeclaredCase` and `UnstableCase` in `cstack/src/publish/old-test-verdict.ts` get an optional field `snapshot`. `judgeFailures` copies the `snapshot` of a run onto each of its blocking, declared and unstable cases, and leaves the field out when the run has none. Unit 2 builds it. (2026-12-08, plan)
- A line of the refusal, of the section of the pull request body and of the list of unstable cases writes `with its snapshot \`<snapshot path>\` in <version words>` in place of `in <version words>` when the case has a `snapshot`. For example: `` - `test/a.test.ts`: "prints the value", with its snapshot `test/__snapshots__/a.test.ts.snap` in the version on the target branch. The approved plan does not declare it. `` A case without a `snapshot` keeps the text of today, word for word. Unit 2 builds it. (2026-12-08, plan)
- When the run of an owner cannot run, the message is `cstack publish: the test file <test file>, with its snapshot \`<snapshot path>\` in <version words>, could not run, because <problem>. Every file is back. Nothing was pushed.` A run without a `snapshot` keeps the message of today. Unit 3 builds it. (2026-12-08, plan)
- A run with a `snapshot` writes it into `record.runs` of `publish.json`, right after `version`. A run without one has no such field. `OldTestsRecord` in `cstack/src/run-state.ts` gets `snapshot?: string` on its runs and on its declared cases. Unit 3 builds it. (2026-12-08, plan)
- The last line of a check that passes counts the runs that `oldTestRuns` gave for both groups, without the second runs of a failing file: `cstack publish: the old tests ran on <n> file(s), and none of them blocks the push.` Unit 3 builds it. (2026-12-08, plan)
- `runTests` in `cstack/src/test-run.ts` gets an optional option `env`, a record of variable names and values. The shell then starts with a copy of `process.env` with these variables on top. Without the option, the shell inherits the environment as today. `runTests` never writes to `process.env`. Unit 4 builds it. (2026-12-08, plan)
- `TemporaryPatchOptions.test` in `cstack/src/temporary-patch.ts` gets the same optional `env`, and `runTemporaryPatch` hands it to `runTests`. The check of the old tests passes `{ CI: "true" }` for a run with `ci: true`, and no `env` otherwise. The code carries a `WHY: ADR-PVL-C` comment that says that `CI=true` stops vitest and Jest from writing the old snapshot. Unit 5 builds it. (2026-12-08, plan)
- The audit line of a run with a `snapshot` is `publish: old test <test file> with its snapshot <snapshot path> in <version words>: <n> case(s)`, with both paths quoted by `caseName`, and `, run twice` at the end as today. `oldTestLines` uses the field only when it is a string. Unit 6 builds it. (2026-12-08, plan)
- The fake runner of `cstack/test/helpers/publish-env.ts` reads one more kind of line, `snapshot <name>: <path>`. It looks for the line `<name> = <text>` in `<folder>/__snapshots__/<file name>.snap` next to the test file, where `<text>` is the content of `<path>` without its final line break. The case passes when that line holds the same text, and fails when it holds another text. When the line is missing and the variable `CI` is empty, the runner adds the line to the snapshot file and the case passes, as vitest does. When the line is missing and `CI` is not empty, the case fails and nothing is written. The comment above the runner names the three kinds of lines. Unit 3 builds it. (2026-12-08, plan)
- The plan guide gets these two sentences in its bullet "Existing tests", right before its last sentence: "When a unit updates a snapshot on purpose, such as `test/__snapshots__/a.test.ts.snap`, it changes the cases of the test file that owns it, here `test/a.test.ts`. Declare those cases too, and put that test file on the `Files` line of the unit." Unit 8 builds it. (2026-12-08, plan)
- Unit 8 changes the existing case "plan guide: the declared changes of existing tests > the Existing tests bullet asks for a Changes test line with the case name of the target branch" of `cstack/test/guides/plan-guards.test.ts` on purpose, as its `- Changes test:` line says. (2026-12-08, the user, through the coordinator)
- The plan is approved as it is, with its eight units. (2026-12-08, the user, through the coordinator)
- #185 also adds one sentence to the paragraph of `cstack publish` in `README.md`, and it calls `oldTestLines` from `cstack/src/audit/old-tests.ts` without changing that file. Whichever of the two tickets merges second updates its branch on `main`. (2026-12-08, the coordinator)
- Ticket #185 is merged into `main` (pull request #194, merge commit 0aed676). In the update-branch phase, bring its changes in, solve any conflict, and run the whole test suite again before the publish. Check that the audit line of a run with a snapshot (unit 6) reads well in the lines that `cstack publish` now prints through `oldTestLines`. (2026-12-08, from the coordinator)

## Architecture

The approach is locked by the ticket and the answers of the question round, so there was no real choice to compare. The listing marks each snapshot entry with the test file that owns it. A small pure function, `oldTestRuns`, turns each group into its runs: the owner in place of its snapshot, once per group, with the flag that says whether the run gets `CI=true`. `checkOldTests` loops over these runs instead of the entries, and keeps the patch and the watched files of the group as they are. The snapshot path travels from the run to the record, the verdict, the messages and the audit line in one optional field. `CI=true` reaches only the test process, through a new optional `env` of `runTests` and of the round trip. No new decision since the question round.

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

### Unit 1: Mark a changed snapshot with the test file that owns it
- Files: `cstack/src/publish/old-tests.ts`, `cstack/test/old-tests.test.ts`
- Test: `cstack/test/old-tests.test.ts`: listOldTests > marks a changed snapshot with the test file that owns it, also at the root of the repository
- Test: `cstack/test/old-tests.test.ts`: listOldTests > leaves the owner out when HEAD lacks the test file or when the file that the snapshot names is not a test file
- Test: `cstack/test/old-tests.test.ts`: listOldTests > marks a snapshot of a unit commit with the test file that owns it
- Test: `cstack/test/old-tests.test.ts`: oldTestRuns > runs the owner in place of its snapshot, once when the owner has an entry of its own, and a snapshot without an owner on its own
- Test: `cstack/test/old-tests.test.ts`: oldTestRuns > sets ci only for a run whose group puts back the old snapshot of the file that runs
- Minimum code: Export `snapshotOwner(path)` from `cstack/src/publish/old-tests.ts`, with the naming rule of `## Decisions`. Add the optional field `owner` to `OldTestFile`, and set it in both groups of `listOldTests` as `## Decisions` says, with `isTestFile` and `has(root, "HEAD:<owner>")`. Export the type `OldTestRun` and the pure function `oldTestRuns(group)`, with the rules of `## Decisions`; it reads no git and no file. The first case follows the acceptance line of the ticket: a branch that changes only `__snapshots__/a.test.ts.snap` at the root, with `a.test.ts` at the root, and also `test/__snapshots__/b.test.ts.snap` with `test/b.test.ts`; it also checks that a changed test file of the same branch has no `owner`. The second case also checks that a third snapshot of the same branch gets its owner, so it cannot pass before the code exists. The cases of `oldTestRuns` build their entries by hand, with an empty `patch`. The case of `ci` checks a run with `ci: true` for an owner run, for a test file that changed with its snapshot, and for a deleted test file whose deleted snapshot has no owner, and a run with `ci: false` for a test file without a snapshot in its group.
- Refactor: None.
- Commit message: feat(cli): mark a changed snapshot with the test file that owns it
- Depends on: none

### Unit 2: Name the snapshot in the verdict of the old tests
- Files: `cstack/src/publish/old-test-verdict.ts`, `cstack/test/old-test-verdict.test.ts`
- Test: `cstack/test/old-test-verdict.test.ts`: judgeFailures > keeps the snapshot of a run on its blocking, declared and unstable cases
- Test: `cstack/test/old-test-verdict.test.ts`: refusalText > names the snapshot of a blocking case that ran because its snapshot changed
- Test: `cstack/test/old-test-verdict.test.ts`: pullRequestSection > names the snapshot of a declared case and of an unstable case that ran because their snapshot changed
- Minimum code: Add the optional field `snapshot` to `FileRun`, `BlockingCase`, `DeclaredCase` and `UnstableCase`. In `judgeFailures`, copy it onto each case, and leave it out when the run has none. Write one small helper that gives `in <version>` or `with its snapshot \`<snapshot>\` in <version>`, and use it in `refusalText` and in both lists of `pullRequestSection`, with the exact texts of `## Decisions`. The existing cases of this file keep their exact texts.
- Refactor: None.
- Commit message: feat(cli): name the snapshot of an old test run in the refusal and the pull request
- Depends on: none

### Unit 3: Run the test file that owns a changed snapshot in the check of the old tests
- Files: `cstack/src/publish/old-tests.ts`, `cstack/src/run-state.ts`, `cstack/test/helpers/publish-env.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > runs the test file that owns a changed snapshot with the old snapshot back, refuses the push, and names the case and the snapshot
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > lets a case of the test file that owns a changed snapshot through when the approved plan declares it
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > puts a changed snapshot back with the same fingerprint after the run of the test file that owns it
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > runs a test file that changed together with its snapshot once for each version, and counts the runs in its last line
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > gives 5 when the test file that owns a changed snapshot writes no report, and names the snapshot
- Negative criterion 1: cstack publish runs the old tests before the push > runs the test file that owns a changed snapshot with the old snapshot back, refuses the push, and names the case and the snapshot
- Minimum code: In `checkOldTests`, loop over the runs that `oldTestRuns` gives for each group, in place of the entries, and run `run.file` with the per-file command. Keep the patch, `patchFiles` and `watched` of the group. Pass `snapshot` into `record.runs` and into the runs that `judgeFailures` gets, and use the message of `## Decisions` when an owner run cannot run. Count the runs in the last line. Add `snapshot?: string` to the runs and the declared cases of `OldTestsRecord`. Add the line `snapshot <name>: <path>` to the fake runner of `cstack/test/helpers/publish-env.ts`, as `## Decisions` says, and update its comment. The cases use a test file `test/snap.test.ts` on `main` with the line `snapshot prints the value: src/value.txt`, its snapshot `test/__snapshots__/snap.test.ts.snap` with `prints the value = good`, and `src/value.txt` with `good`. The branch changes `src/value.txt` to `bad` and the snapshot to `prints the value = bad`, and leaves the test file as it is. The first case checks exit code 1, the refusal line with the snapshot words, the runner log with the test file twice, and `snapshot` in the first run of `publish.json`. The declared case adds a `- Changes test:` line for `test/snap.test.ts`: prints the value, and that file on the `Files` line of unit 1 of the plan of `makePublishEnv`, and checks that the body of the pull request names the snapshot. The case of both versions commits the test file and its snapshot on `main`, then changes both in a unit commit and again in a later commit, with changes that keep every case passing; it checks the runner log with the test file twice and the last line `the old tests ran on 2 file(s)`. None of these cases depends on the variable `CI`, because the old snapshot of each holds every entry.
- Refactor: None.
- Commit message: feat(cli): run the test file that owns a changed snapshot in the check of the old tests
- Depends on: 1, 2
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 4: Let a test run get extra environment variables
- Files: `cstack/src/test-run.ts`, `cstack/test/test-run.test.ts`
- Test: `cstack/test/test-run.test.ts`: runTests > gives the script the variables of the env option on top of the environment of cstack, and leaves process.env unchanged
- Minimum code: Add the optional `env` to the options of `runTests`. When it is given, spawn the shell with `env: { ...process.env, ...options.env }`. Otherwise spawn it as today. The case sets `CI` to an empty value and another variable to a known value with `vi.stubEnv`, and restores them with `vi.unstubAllEnvs()` at its end. It checks that a script that prints both variables gets `true` and the known value with the option `{ CI: "true" }`, gets an empty `CI` without the option, and that `process.env.CI` is still empty after the run.
- Refactor: None.
- Commit message: feat(cli): let a test run get extra environment variables
- Depends on: none
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "testScript > replaces {report} with \"$2\" and {file} with \"$1\", and never writes a real path".

### Unit 5: Set CI=true for a run whose group puts back the old snapshot of its test file
- Files: `cstack/src/temporary-patch.ts`, `cstack/src/publish/old-tests.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > sets CI for the run of a test file whose snapshot changed, so that a missing entry fails and the snapshot is not written
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > sets CI for a test file that changed together with its snapshot
- Minimum code: Add the optional `env` to `TemporaryPatchOptions.test`, and hand it to `runTests` in `runTemporaryPatch`. In `checkOldTests`, pass `env: { CI: "true" }` for a run with `ci: true`, with the `WHY: ADR-PVL-C` comment of `## Decisions`. Both cases set `CI` to an empty value with `vi.stubEnv("CI", "")` and restore it with `vi.unstubAllEnvs()`, so they give the same result where `CI` is set, such as on GitHub Actions. In both, the old snapshot on `main` lacks the entry of a second case of the test file: the test file has `snapshot first: src/first.txt` and `snapshot second: src/second.txt`, and the snapshot holds only `first = one`. In the first case the branch changes only the snapshot, adding `second = two`. In the second case the branch changes the test file and the snapshot together. Each case checks exit code 1, a refusal line that names the case "second", the runner log, and that the snapshot file and `git status` are as before the check, with no marker left. Before this unit the fake runner writes the missing entry, so the check stops with exit code 5 instead.
- Refactor: None.
- Commit message: feat(cli): run a test file with CI=true when the check puts back its old snapshot
- Depends on: 3, 4
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 6: Name the snapshot in the audit line of the old tests
- Files: `cstack/src/audit/old-tests.ts`, `cstack/test/audit.test.ts`
- Test: `cstack/test/audit.test.ts`: cstack audit: the check of the old tests > names the snapshot of a run that a changed snapshot caused
- Minimum code: In `oldTestLines`, write the line of `## Decisions` for a run whose `snapshot` is a string, and keep the line of today for every other run. The case writes a `publish.json` with one run that has a `snapshot` and one run that has none, and checks both lines.
- Refactor: None.
- Commit message: feat(cli): name the snapshot of an old test run in cstack audit
- Depends on: 3

### Unit 7: Describe the snapshots and the fixtures in the README
- Files: `README.md`
- No test: The unit changes prose only. The tests of units 3 and 5 check the behaviour that it describes.
- Minimum code: In the paragraph of `cstack publish`, right after the sentence "It runs only these files, never the whole test suite.", add these three sentences. "When your branch changes a snapshot, such as `test/__snapshots__/a.test.ts.snap`, the check runs the test file that owns it, here `test/a.test.ts`, with the old snapshot back." "That run gets the variable `CI` set to `true`, so the test runner cannot write the snapshot." "A fixture that changed without its test file is not checked, because nothing ties a fixture to the test that reads it." Follow the documentation rules of the session: one idea per sentence.
- Refactor: None.
- Commit message: docs: describe the check of a changed snapshot in the README
- Depends on: 5

### Unit 8: Tell the plan to declare the cases of the test file that owns an updated snapshot
- Files: `cstack/guides/resolve-issue/plan.md`, `cstack/test/guides/plan-guards.test.ts`
- Test: `cstack/test/guides/plan-guards.test.ts`: plan guide: the declared changes of existing tests > the Existing tests bullet asks to declare the cases of the test file that owns an updated snapshot
- Changes test: `cstack/test/guides/plan-guards.test.ts`: plan guide: the declared changes of existing tests > the Existing tests bullet asks for a Changes test line with the case name of the target branch — The bullet gets two more sentences about snapshots, so the constant `EXISTING`, which holds the whole bullet word for word, gets them too.
- Minimum code: Write the new case first. It checks that the bullet "Existing tests" holds the two sentences of `## Decisions` right before its last sentence, "Only the declarations of the approved plan count, so write them all before the gate." Then add the two sentences to the bullet in `cstack/guides/resolve-issue/plan.md`, and add them to the constant `EXISTING` of the test, at the same place. After the change, run `cstack/test/skill-size.test.ts` and the end-to-end tests of `cstack/test/e2e/`, which use `e2e/chain.ts`, because the wording script does not cover them. When an end-to-end case passes its five-second limit, run its file alone before you look for a bug. On 2026-12-08, `node cstack/scripts/check-wording.ts` found no problem in a draft of the new bullet, with the place `cstack/guides/resolve-issue/plan.md`.
- Refactor: None.
- Commit message: feat(skill): tell the plan to declare the cases of the test file that owns an updated snapshot
- Depends on: none
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "plan guide: the three guards > Test cases bullet says: Write one `Test` line for each new case of a unit,", "plan guide: the three guards > Test cases bullet says: A case that the plan does not name is not checked ", "plan guide: the three guards > Test cases bullet says: For each negative criterion, add a `- Negative cri", "plan guide: the three guards > Test cases bullet says: That unit also lists, on its `Files` line, the cod", "plan guide: the three guards > Facts bullet says: Every fact about the code or about production that", "plan guide: the three guards > Facts bullet says: Nothing may follow the source.", "plan guide: the three guards > Facts bullet says: A fact that no file shows becomes a blocking quest", "plan guide: the three guards > Facts bullet says: A change to something that the ticket fixes goes u".

## Documentation duties

- README: applies, written to `README.md` by unit 7. It covers the paragraph of `cstack publish`.
- The guides: applies, written to `cstack/guides/resolve-issue/plan.md` by unit 8.
- ADR-PVL-C: applies, written to `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md` and committed in the document phase. The part "Decision for the versions" gets the rule for snapshots: the test file that owns a changed snapshot runs in its place, once per group, and every run whose group puts back the old snapshot of its test file gets `CI=true`. It says why `CI=true` was chosen over `UPDATE_SNAPSHOT=none`: vitest and Jest both read `CI`, while only vitest reads `UPDATE_SNAPSHOT`. The part "Consequences" gets these limits: a fixture that changed without its test file still escapes the check, a snapshot that a project keeps at a path of its own choice has no owner and runs on its own, a test file and its snapshot can come from two different unit commits in the second group, a machine that sets `UPDATE_SNAPSHOT` can still make vitest write and the push then stops with exit code 5, `CI=true` also changes a test that skips a case in CI, and an obsolete entry of the old snapshot fails as a case named after the test file. The `WHY: ADR-PVL-C` comments of `checkOldTests` and of unit 5 name it.
- Specification page: applies, written to `docs/projects/protect-the-verification-loop.md` in the document phase. The line about ADR-PVL-C in section 9 says that #186 added the rule for snapshots.
- Manifest of the commands: does not apply, because no exit code and no usage line change.
- Comment on the ticket #186: applies, written in the document phase. It says what was built, the answers of the user, and what is left.
- Comment on the ticket #185: applies, written in the document phase. It says that `oldTestLines` now names the snapshot of a run that a changed snapshot caused, and that `publish.json` holds a new optional field `snapshot` on its runs and declared cases.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: which runs of the check set CI=true
Vitest writes into a snapshot file during a run when the variable `CI` is empty: a missing entry, a missing file, or the same entries in its own order. With `CI=true` it never writes these, but an obsolete entry, which no case uses, then becomes a failing case named after the test file. Which runs of the check of the old tests should set `CI=true`: only the run of a test file that a changed snapshot caused, every run whose group puts back the snapshot of the file that runs, or every run of the check?
- For: the user
- Answer: every run whose group puts back the old snapshot of the file that runs gets `CI=true`. This covers the test file that runs because its snapshot changed, and also a test file that changed together with its snapshot. Runs whose group puts back no snapshot of the file that runs keep the environment of today. The user picked the recommended option in French, through the coordinator, on 2026-12-08.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes (2026-12-08). The new `env` option of `runTests` is optional, and its other four callers (`changed-test.ts`, `unit-green.ts`, `unit-red.ts`, `publish.ts`) pass none, so they do not change. `OldTestFile`, `judgeFailures` and `oldTestLines` have no caller outside the publish step, the audit and their tests. `old-tests.ts` usually changes with `publish.test.ts`, `publish-env.ts` and `run-state.ts`, and the branch changed all of them. The `WHY: ADR-PVL-C` comments name the ADR, which the document phase updates.

Reviewers (2026-12-08). Correctness: no finding. Security: no finding. Conventions: the ADR-PVL-C text is missing from the branch. This is by plan, because the document phase writes it, so nothing to fix now. Simplicity: five small suggestions about conditional spreads and a counter. Declined, because the explicit forms keep the optional fields absent from `publish.json` and from the spawn options, and the gain is about twelve lines. No follow-up needed.

Independent review: none. The reviewer changed nothing and made no commit. It ran the type check and the full test suite (122 files, 2328 tests), and both passed. Judgment calls for the pull request body: (1) A trial merge with the new `main` shows one conflict, in `README.md`, where #185 and this ticket both add to the paragraph of `cstack publish`. The update-branch phase solves it and runs the full suite again. (2) No test of `temporary-patch.test.ts` checks the new `env` option of `runTemporaryPatch` on its own. The publish tests cover it from start to end. A small direct test could be added later, and this is not a defect. The text of ADR-PVL-C is still to be written in the document phase.

## Briefing

### What you should know about what was built

The check of the old tests now runs the test file that owns a changed snapshot, with the old snapshot back, instead of the snapshot file alone. That run gets `CI=true`, so vitest and Jest cannot write into the old snapshot during the check. It does what the ticket asks. I ran the type check and the whole suite myself on the branch as it is now, after the update on `main` that brought in the ticket that prints the check (#185): 122 files and 2344 tests pass.

**What to watch.**

- The first real ticket, after the next release, that updates a snapshot on purpose. If its plan does not declare the cases of the test file that owns the snapshot, the push is refused and the run asks one late question. The new sentence of the plan guide is there to prevent this, so check that planners follow it.
- `CI=true` changes more than snapshots. Vitest then refuses a `.only`, and a test that skips a case in CI skips it in the check too. This repository has neither, but another project could see a case fail or vanish only in this check.
- If the check stops with exit code 5 on a snapshot, look first for the variable `UPDATE_SNAPSHOT` on the machine, then for an obsolete entry in a badly sorted snapshot. These are the two known ways vitest can still write the file.

**What changed since the plan.**

- ADR-PVL-C lists six limits instead of the three of the question round: it also names `UPDATE_SNAPSHOT`, the side effect of `CI=true`, and the obsolete entries, which the plan's documentation duties had already announced.
- The expected conflict in `README.md` with #185 was solved by keeping both additions to the paragraph of `cstack publish`.

#### Details

What was built matches the plan. `snapshotOwner` and `oldTestRuns` in `cstack/src/publish/old-tests.ts` (lines 36 to 61) turn each group into its runs, and `checkOldTests` loops over these runs (line 184) while it keeps the patch, `patchFiles` and `watched` of the group (lines 186 to 188). The `CI` value reaches only the child process, through the spread at line 200 and the new `env` option of `runTests` (`cstack/src/test-run.ts`, line 135), which copies `process.env` and never writes to it. The snapshot path travels in one optional field to `publish.json`, the verdict, the refusal, the pull request section and the audit line. The acceptance lines of the ticket map to the cases of `cstack/test/old-tests.test.ts` and of the block "cstack publish runs the old tests before the push" in `cstack/test/publish.test.ts` (from line 1368). The negative criterion is proved by the case "runs the test file that owns a changed snapshot with the old snapshot back, refuses the push, and names the case and the snapshot".

Verification. The branch was updated on `main` by a rebase: its merge base is now `d181ef7`, which holds #185 (merge `0aed676`). The independent review had run the suite before that update (2328 tests). The coordinator asked for the whole suite again after the update (`## Decisions`, the line about #185 merged), and the plan file did not record that run. So I ran `npm run typecheck` and `npm test` in `cstack/` on 2026-12-08: the type check passed, and 122 files with 2344 tests passed in 196 seconds. The coordinator also asked to check that the audit line of an owner run reads well in what `cstack publish` now prints. `cstack/src/commands/publish.ts` (line 256) prints `oldTestLines(folder, true)` as they are, so the line is the one that `cstack/test/audit.test.ts` (line 1821) checks: `publish: old test "<test file>" with its snapshot "<snapshot>" in <version words>: <n> case(s)`. No publish test asserts that printed line for an owner run on a passing push. This is not a defect, because the text comes from the same function, but a case in the declared-snapshot test of `publish.test.ts` could check it later.

First point to watch. Undeclared snapshot updates now block. `judgeFailures` (`cstack/src/publish/old-test-verdict.ts`, line 86 and following) lets a failing case of the owner through only with a `- Changes test:` line of the approved plan, and that line needs the owner on the `- Files:` line of the unit (`cstack/src/plan/read.ts`, line 529). The plan guide now says so (`cstack/guides/resolve-issue/plan.md`, line 37). Both the code and the guide ship in the same release, so no run sees one without the other. If a planner misses it, the cost is one late blocking question at the publish step, never a silent pass. Nothing happens by default if nobody watches, except that extra stop.

Second point to watch. Vitest sets `allowOnly` to `!isCI` by default (`cstack/node_modules/vitest/dist/chunks/defaults.B1FCaFfh.js`, line 51), so with `CI=true` a test file that holds `.only` reports its cases as failing instead of running only some of them. In the second group a unit version of a test file could hold a `.only`, and the owner run would then fail. That failure is arguably the safer outcome, because `.only` hides cases, but the message will surprise the user. A test that reads `CI`, for example with `skipIf(process.env.CI)`, skips that case only in the runs with `CI=true`. ADR-PVL-C names the second effect. I found no use of either in `cstack/src` or `cstack/test`. Inline snapshots (`toMatchInlineSnapshot`) live in the test file itself. A run without `CI` of an old test file whose inline snapshot is empty could make vitest write the test file, which is watched, so the round trip would stop with exit code 5 as it does today. This is unlikely, because vitest fills an empty inline snapshot on the first run before any commit, and this ticket does not change it.

Third point to watch. Vitest reads `UPDATE_SNAPSHOT` before `CI` (`cstack/node_modules/vitest/dist/chunks/index.Di8au7q4.js`, lines 9015 and 9019), and the check leaves that variable alone by decision. A snapshot with an obsolete entry that is also out of order is rewritten by vitest in both modes (`## Code mapping`, "What vitest does with a snapshot"). Both cases make the round trip find a changed watched file and stop with exit code 5 and a kept marker. ADR-PVL-C names the first case and the obsolete entries.

The trade-offs taken match the answers of the question round. Blocking question 1 was answered with the middle option, and `oldTestRuns` sets `ci` for every run whose group holds an entry whose `snapshotOwner` is the file of the run. The tests of unit 5 check both the owner run and a test file that changed together with its snapshot. Open questions 2 to 8 of the question round were all built as accepted: the audit line (unit 6), the `README.md` sentences (unit 7, three sentences), `UPDATE_SNAPSHOT` left alone, `CI` passed only to the child, the plan guide sentence (unit 8, two sentences), and the ADR limits. ADR-PVL-C got six consequences, which `## Documentation duties` listed before the build, so the step from three to six is not a new decision. The independent review noted that no test of `cstack/test/temporary-patch.test.ts` checks the new `env` option of `runTemporaryPatch` on its own. The publish tests cover it from start to end, so this stays a possible small follow-up and not a defect.

I found no new question for anyone after the build.

I checked security, data model lock-in, scale, operations and cost, reversibility and UX edge cases, and found nothing there. The new fields of `publish.json` are optional, older records stay readable, the extra runs are at most one per changed snapshot, and the change can be reverted by reverting the branch.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): run the test file that owns a changed snapshot in the check of the old tests

````markdown
## What this does

When a branch changes a snapshot file and not its test file, the check of the old tests now runs the test file that owns the snapshot. It runs that file with the old snapshot back. Before, it ran only the `.snap` file, which holds no test case, so a rewritten snapshot never blocked the push.

A snapshot `<folder>/__snapshots__/<name>.snap` belongs to `<folder>/<name>`. A snapshot at the root of the repository belongs to `<name>`. When the owner is already in the same group, it runs once. A declaration of a case of the owner counts as for any other old test.

## Key decisions

- Every run whose group puts back the old snapshot of its test file gets `CI=true`. Vitest then cannot write a missing entry into the old snapshot. We chose `CI` over `UPDATE_SNAPSHOT=none` because vitest and Jest both read `CI`. The variable reaches only the test process, through a new optional `env` of `runTests`.
- The refusal, the pull request section, `publish.json` and the audit line name the snapshot with the words "with its snapshot". `publish.json` gets a new optional field `snapshot`, so older records stay readable.
- ADR-PVL-C has the rule for snapshots and six limits. A fixture that changed without its test file still escapes the check.
- The plan guide now asks a plan to declare the cases of the test file that owns an updated snapshot. The README paragraph of `cstack publish` describes the check.

## Files touched

The listing and the run loop are in `cstack/src/publish/old-tests.ts`. The messages are in `cstack/src/publish/old-test-verdict.ts`. The audit line is in `cstack/src/audit/old-tests.ts`. `cstack/src/test-run.ts` and `cstack/src/temporary-patch.ts` carry the new `env`. The tests are in `cstack/test/`. The plan is `docs/plans/2026-12-07-186-run-the-test-that-owns-a-changed-snapshot-in-the-check-of-the-old-tests.md`.

## Review

Four reviewers and an independent reviewer found no bug. The independent review changed nothing. It raised two judgment calls. The README conflict with #185 was solved when the branch was updated on `main`. No test checks the new `env` of `runTemporaryPatch` on its own, and the publish tests cover it from start to end.

`npm run typecheck` and the full `npm test` pass: 122 files, 2344 tests.

Fixes #186
````

## Documentation

- Comment on the ticket #186, posted on 2026-12-08: https://github.com/gambitl/claude-code-stack/issues/186
- Comment on the ticket #185, posted on 2026-12-08: https://github.com/gambitl/claude-code-stack/issues/185
- ADR-PVL-C: `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`, new part "Decision for snapshots" and six new consequences.
- Specification page: `docs/projects/protect-the-verification-loop.md`, section 9, the line about ADR-PVL-C.
- README: `README.md`, paragraph of `cstack publish`, written by unit 7.
- Guide: `cstack/guides/resolve-issue/plan.md`, written by unit 8.

## Executor notes

- A sub-agent report reached me only after my turn ended, three times (units, the independent reviewer and the CTO advisor), and the harness asked for my report each time, so the coordinator relayed their results.
- A plan edit that searched `## Documentation` also matched `## Documentation duties` and cut part of the file. I restored it from git, and one broken intermediate commit stays in history.
- My first Hand-off log line went to the end of the file, which is the History part, because `## Hand-off log` is not the last section.

## Hand-off log

- 2026-12-08, executor: moved the ticket #186 to "in progress", built the eight units, ran the four reviewers and the independent review, rebased on `main` after #185 (one conflict in `README.md`, solved), wrote ADR-PVL-C, the comments on #186 and #185, the briefing and the pull request draft. Full suite: 122 files, 2344 tests pass.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

**Which runs of the check of the old tests get `CI=true`?** Without `CI`, vitest writes into a snapshot file during the run: a missing entry, a missing file, or entries in another order. With `CI=true` it writes nothing, and a missing entry becomes a failing case that you see. The draft proposed `CI=true` only when the test file runs because its snapshot changed alone. I would rather set `CI=true` every time the group puts back the snapshot of the file that runs, including when the test file and its snapshot changed together. Otherwise the same pair, a test file with its old snapshot, gives a readable failing case in one situation. In the other, it stops the push with exit code 5 and leaves a marker that blocks every `cstack` command until someone repairs the files. Runs without a snapshot in their group do not change.

**I will do this unless you say no.**

- The audit line of a run that a snapshot caused names that snapshot too. The ticket that prints the check at the end of `cstack publish` (#185) reuses these lines.
- The paragraph of `cstack publish` in `README.md` gets two sentences, one for snapshots and one for fixtures. #185 may touch the same paragraph, so the branch update may need a small merge.
- I leave `UPDATE_SNAPSHOT` alone. When a machine sets it, the round trip sees the changed file and stops, as today.
- I pass `CI` only to the test process, through a new optional option of `runTests`. I never set it in the `process.env` of `cstack`, because the publish tests run in the same process and it would leak into other cases.
- The plan guide gets one sentence: a unit that updates a snapshot changes the cases of the test file that owns it, so the plan declares them and puts that test file on `- Files:`. Without it, the first intended snapshot update blocks a push and forces a late question to you.
- ADR-PVL-C names three limits: fixtures, snapshots kept at a custom path, and a test file and its snapshot that come from two different unit commits.

**I checked it myself.**

- Vitest 5.1.0, run with this repository's per-file command on a scratch repository, writes nothing with `CI=true`, except an obsolete entry in a badly sorted file, which the round trip already catches. I read the lines of vitest that decide this.

**Good to know.**

- `CI=true` also changes a test that skips a case in CI. This repository has none, but in another repository it could hide a case.
- With `CI=true`, an obsolete entry in the old snapshot fails as a case named after the path of the test file, so its message will look odd.

#### Details

Blocking question 1, which runs get `CI=true`, cannot be answered by a test, because it is a choice of behaviour. I disagree with the draft recommendation, which limits `CI=true` to the run of an owner that a changed snapshot caused. The draft relies on the words "as today" of the acceptance line about a test file that changed with its snapshot. That line is about the number of runs ("runs once per version"), not about their environment, so the middle option meets it too. In the first group, a test file and its snapshot that both changed both go back to the merge base, so they agree and `CI=true` changes nothing in practice. In the second group, they can come from two different unit commits (`listOldTests`, `cstack/src/publish/old-tests.ts`, lines 77 to 87, picks the newest unit commit for each file separately). There, vitest without `CI` writes the missing entry into a watched file (line 152). The round trip then returns "not back" (`cstack/src/temporary-patch.ts`, line 271), and the check stops with exit code 5 and keeps the marker (`old-tests.ts`, line 175). With `CI=true`, the same situation gives a failing case, which the user can declare through a blocking question. So the rule "set `CI=true` when the group holds a snapshot entry whose owner is the file that runs" gives one behaviour for one situation. Setting `CI=true` on every run was rejected because it changes runs that have nothing to do with snapshots, for example a test that skips a case when `CI` is set. If nobody decides, the draft recommendation applies, and the second group keeps the exit code 5 outcome for a test file that changed with its snapshot.

The audit line (`oldTestLines`, `cstack/src/audit/old-tests.ts`, line 26) prints `in <version words>` for each run. #185 reuses `oldTestLines` without changing it, according to its scope item 1, so changing this file does not collide with #185. Without the change, the line of an owner run would claim that the test file itself ran in the version of the target branch. This is non-blocking.

The `README.md` paragraph is non-blocking. #185 scope item 4 may change the same paragraph, so the update of the branch may meet a small conflict.

Leaving `UPDATE_SNAPSHOT` alone is non-blocking. Vitest reads it before `CI` (`cstack/node_modules/vitest/dist/chunks/index.Di8au7q4.js`, lines 9015 and 9019). That line also accepts the value `none`, which would stop writes too. I rejected `UPDATE_SNAPSHOT=none` because only vitest reads it, while `CI` is also read by Jest, whose `ci` option defaults to the CI detection of the environment. A machine that sets `UPDATE_SNAPSHOT` makes the round trip stop with exit code 5, which ADR-PVL-C already lists as a consequence.

Passing `CI` through an option of `runTests` is non-blocking. `runTests` spawns the shell with no `env` option (`cstack/src/test-run.ts`, line 131), so today the child inherits the environment of `cstack`. The new option must merge `CI=true` into a copy of `process.env`. The publish tests call `publish()` in the same process (`cstack/test/publish.test.ts`, line 17), so a write to `process.env` would leak into later cases and into the whole-suite run of `publish.ts` (line 223). `runTests` has five callers, so the option stays optional.

The sentence in the plan guide is non-blocking, but it adds a file to the scope of the ticket. Today, `cstack/guides/resolve-issue/plan.md` (line 37) asks the plan to declare the cases of an existing test when a unit changes the behaviour that it checks. A planner thinks in test files that change, and an updated snapshot leaves its test file unchanged. After this ticket, every intended snapshot update that the plan does not declare blocks the push (`cstack/src/publish/old-test-verdict.ts`, line 121). The declaration also needs the owner on the `- Files:` line of the unit (`cstack/src/plan/read.ts`, line 529). No other ticket of this wave changes `plan.md`. Run `check-wording.ts` on the sentence before the plan fixes it. If nobody decides, the guide stays as it is, and the publish guide (`publish.md`, line 47) still lets a run recover with a late declaration and a blocking question, at the cost of one more stop for the user.

The ADR limits are non-blocking. Vitest and Jest can keep snapshots at a custom path (`resolveSnapshotPath`), and vitest's `toMatchFileSnapshot` writes to any path the test names. Such a file has no owner by the naming rule, so it runs on its own and never blocks, like a fixture. The mixed versions of the second group are draft item 5. With the middle option above, they give a failing case that the user can declare, never a silent write.

The vitest test of the code mapping holds up. I read the lines it cites: the choice of the snapshot mode (`index.Di8au7q4.js`, line 9019) and the failure for obsolete entries when the mode is `none` (`index.CZzC1gGg.js`, line 8342). The per-file command in `.cstack/settings.json` (line 5) adds no flag that changes the snapshot mode.

A test that calls `skipIf(process.env.CI)` or reads `CI` in another way behaves differently in an owner run. I found no such use in `cstack/src` or `cstack/test`. With `CI=true`, an obsolete entry gives a failing case named after the test file path. The verdict builds its line with `caseWords` (`old-test-verdict.ts`, line 62), so the refusal shows that path twice. A declaration of the whole file covers it.

Facts that the plan should add to `## Facts` if it keeps these points: the plan guide rule at `cstack/guides/resolve-issue/plan.md`, line 37, and the `- Files:` rule at `cstack/src/plan/read.ts`, line 529.

I checked security, data model lock-in, scale, operations and cost, and found nothing there: the new fields of `publish.json` are optional, the extra runs are one per changed snapshot, and no new dependency or recurring cost appears.

### Open questions and answers

1. Blocking question 1, which runs of the check set `CI=true`. Answered on 2026-12-08 by the user, through the coordinator: every run whose group puts back the old snapshot of the file that runs. My first draft recommended only the run of a test file that a changed snapshot caused. After the advice under "Questions you may not be asking", I recommend every run whose group puts back the snapshot of the file that runs. In the second group, a test file and its snapshot can come from two different unit commits, so without `CI` vitest can write a missing entry and the check stops with exit code 5 and a marker. With `CI=true` the same situation gives a failing case that the user can read and declare. Runs whose group holds no snapshot of the file that runs keep the behaviour of today. I checked the behaviour of vitest on 2026-12-07 with the per-file command of `.cstack/settings.json` and this repository's vitest 5.1.0, on a scratch repository outside the worktree. The results are under "What vitest does with a snapshot" in `## Code mapping`, and the lines of vitest that decide it are in `## Facts`. In short, `CI=true` stops every write that I could cause, except one: an obsolete entry in a file whose entries are out of order. In that case the round trip finds the changed file and stops with exit code 5, as it does today. The price of `CI=true` is that an obsolete entry in the old snapshot becomes a failing case named after the test file. On the first group this needs a target branch whose own CI already fails, because GitHub Actions sets `CI`. On the second group it can happen when a unit committed a snapshot with an obsolete entry and a later fix ran `vitest -u`. Setting `CI=true` on every run would also change today's runs, for example a test that skips a case when `CI` is set.
2. Non-blocking, accepted by the user through the coordinator on 2026-12-08: the audit line of a run that a snapshot caused names the snapshot too, as `publish: old test <test file> with its snapshot <snapshot path> in <version words>: <n> case(s)`. The ticket that prints the check at the end of `cstack publish` (#185) reuses these lines, so without this change they would say that the test file ran in the version of the target branch, which is wrong. This changes `cstack/src/audit/old-tests.ts` and its test, which no other ticket of this wave changes.
3. Non-blocking, accepted by the user through the coordinator on 2026-12-08: the paragraph of `cstack publish` in `README.md` gets two sentences, one about a changed snapshot and one about the limit for fixtures. The ticket #185 may change the same paragraph, so the update of the branch may need a small merge.
4. Non-blocking, accepted by the user through the coordinator on 2026-12-08: the check does not touch the variable `UPDATE_SNAPSHOT`. Vitest reads it before `CI`, so a machine that sets it can still make vitest write. The round trip then stops with exit code 5 and keeps the marker, and ADR-PVL-C names this limit. Removing the variable for the run would put a rule of vitest into `cstack`, which keeps its test commands neutral.
5. Non-blocking, answered on 2026-12-08 through question 7 of the round, where the user accepted that ADR-PVL-C names this limit: in the second group, a test file and its snapshot can come from two different unit commits. A case can then fail on an entry that a later commit added on purpose. With `CI=true` the user sees that failing case and can declare it through a blocking question, so nothing is hidden. ADR-PVL-C names this limit next to the one for fixtures.
6. Non-blocking, accepted by the user through the coordinator on 2026-12-08: the check passes `CI` only to the test process, through a new optional option of `runTests`.
7. Non-blocking, accepted by the user through the coordinator on 2026-12-08: the plan guide gets one sentence about the cases of the test file that owns an updated snapshot.
8. Non-blocking, accepted by the user through the coordinator on 2026-12-08: ADR-PVL-C names three limits, for fixtures, for snapshots at a path of the project's choice, and for a test file and its snapshot from two different unit commits.
9. The user confirmed the negative criterion of the ticket through the coordinator on 2026-12-08.

### Architecture options

