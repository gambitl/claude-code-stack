# Plan: #144 — V2-4: Run the old tests on the new code before the push

Format: cstack-plan/2
Written by: cstack 0.4.1
Date: 2026-12-07
Ticket: https://github.com/gambitl/claude-code-stack/issues/144
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/protect-the-verification-loop.md`), ADRs in `docs/decisions/`
Branch: gambitl/old-tests-before-push
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-07T10:25:17+01:00
Ready for review at: 2026-12-07T12:02:23+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Before `cstack` pushes the branch of a run, it runs the old version of each test that the branch changed or deleted, on the final code. It blocks the push when one of them fails and the approved plan did not declare it.

- **What the title means**: The "old tests" are two groups. The first group is the version on the target branch of each existing test file that the branch changed or deleted. The second group is the version of each test that a unit wrote, as it was in the commit of that unit. "The new code" is the code of the branch at the end of the run.
- **Why we are doing it**: A unit or a review fix can weaken an existing test, or a test that an earlier unit wrote. Review fixes are ordinary commits outside the units, so no other check sees them. The maintainer has seen Claude change tests to make them pass.
- **For the user**: A weakened test shows up before the pull request opens. The pull request lists each intended change of behaviour, and each test that failed once and then passed.

**Goal.** This ticket makes `cstack publish` run the old tests on the new code, with the shared temporary patch, before it pushes. It blocks the push on a failure that the approved plan did not declare, and it adds the declared and unstable cases to the pull request body.

### Where things are today (read first)

* **The steps of `cstack publish`**: `cstack/src/commands/publish.ts`.
  * It reads the plan and the settings (lines 192 to 194).
  * `brokenRules` (line 195, defined at line 66) checks the plan and the branch, and a broken rule refuses with exit 1 (lines 196 to 198).
  * It finds the forge with `detectForge` (line 200) and may update the branch with `updateBranch` (line 211).
  * It runs the whole test suite only when the branch was updated or a test marker exists (line 212), with `runTests(root, testScript(settings.testCommands), undefined)` (line 217).
  * It pushes with `pushBranch` (line 230, defined in `cstack/src/publish/branch.ts` at line 24).
  * `writePublishRecord` writes `publish.json` (lines 235, 248 and 268; defined in `cstack/src/publish/record.ts` at line 31).
* **The pull request body**: the `ready` phase writes it into `## Pull request` (`cstack/guides/resolve-issue/ready.md`, line 15). `readPullRequest` reads it (`cstack/src/plan/read.ts`, line 682). `publish.ts` passes the title and the body to `createGithubPullRequest` (lines 243 to 247; `cstack/src/publish/forge.ts`, line 118), which writes `body.md` and runs `gh pr create --body-file`.
* **The unit commits**: `listUnitCommits` (`cstack/src/plan/commits.ts`, line 20) reads the `Cstack-Unit` line of each commit from the base of the branch to `HEAD`, with `git log` and its trailers (lines 35 to 39). `listCommitFiles` (line 63) lists the files of a commit. `cstack/src/commands/plan-status.ts` uses both (line 40).
* **Review fixes**: `cstack/guides/resolve-issue/review.md` (line 39) says that review fixes are ordinary commits without the `Cstack-Unit` line.
* **Test files and test reports**: `isTestFile()` in `cstack/src/unit-files.ts` (line 10). `testScript()` (line 47) builds the command for one file, and `usesReport()` (line 38) says whether a per-case report exists, in `cstack/src/test-run.ts`. `readJUnitReport` (`cstack/src/junit-report.ts`, line 37) reads the result of each case.
* **The shared temporary patch**: #141 adds the function that applies a patch, runs the tests and puts the files back.
* **The declarations**: #142 adds the unit line `Changes test` and the function that returns the declarations of the approved plan.
* **The publish guide**: `cstack/guides/resolve-issue/publish.md` describes `cstack publish` at line 15. Its paragraph about exit code 1 (lines 41 to 45) sends an open blocking question to the needs-decision path (line 43). That path is described in `cstack/guides/resolve-issue/plan.md` (line 76) and `cstack/guides/resolve-issue/after-build-questions.md` (lines 24 and 28).
* **The specification**: US-2 in `docs/projects/protect-the-verification-loop.md`, the first success measure, and decisions 2 and 5 of its section 9.

### Scope

1. After the existing checks and before `pushBranch`, list the old tests. The first group holds every test file that exists on the target branch and that the branch changed or deleted, in its version from the target branch. The second group holds every test file that a unit commit changed, in its version from the last unit commit that touched it, when the final version differs. A file can be in both groups, and then it runs in both versions, in two passes.
2. Put back these versions for a moment with the shared function of #141. Its marker goes in the run folder.
3. Run only these files, with the per-file test command and its per-case report. Do not run the whole suite again.
4. Run each failing case once more. A case that fails and then passes is unstable. It does not block, and the pull request body lists it.
5. A case that fails twice blocks the push with exit code 1, unless the approved plan declares it. The message names the file and the case.
6. A failing case that the plan declares only after the approval also blocks. Its message says that this is a blocking question for the user. In the publish guide, tell the coordinator to add it as a blocking question after the build, as `after-build-questions.md` says, so the run waits for the user.
7. At the end of the pull request body, `cstack` adds a short section. It lists the declared cases with their reasons, and the unstable cases.
8. Record in `publish.json` which files ran and the result. Make `cstack audit` print it, so the audit shows that the check ran.
9. When nothing changed in any old test, record that there was nothing to check, and go on.
10. When the files are not back after the run, stop as #141 says.
11. Update the paragraph of `cstack publish` in `README.md`, its exit codes in `cstack/src/manifest.ts`, and the paragraph about exit code 1 in `publish.md`.
12. Write `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`. It explains the two groups of old tests, and why a declaration counts only when it was in the approved plan. Link it from section 9 of the specification and from #137.

### Acceptance (TDD)

* The test file of `cstack publish`: write first a branch that weakens an existing test case, so that its old version fails on the new code. See the push go through today, then see `cstack publish` refuse and name the case.
* The same file: a review fix commit changes a test that unit 1 wrote. The version from the commit of unit 1 runs, and a failing case blocks the push.
* The same file: a case that the approved plan declares does not block, and the pull request body lists it with its reason.
* The same file: a case that the plan declares only after the approval blocks, with the message about a blocking question.
* The same file: a case that fails once and then passes does not block, and the body lists it as unstable.
* The same file: only the old test files run, not the whole suite.
* The same file: every test file is back with the same fingerprint after the run.
* `cstack audit` on a fixture run prints the result of the check.
* Negative: an agent cannot unblock the push by adding a declaration after the approval.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: L** · Blocked by: #141, #142, #178 · Feeds: #148

---

### CTO review — run only the old test files, and tell flaky tests apart (2026-12-03)

1. The check runs only the test files concerned, with the per-file test command. The whole suite can take twenty minutes in a large repository, and the third success measure caps the extra cost at 10 percent. The maintainer accepted this on 2026-12-03.
2. A failing case runs once more. A case that fails and then passes is reported as unstable in the pull request, and does not block. Otherwise a flaky test would stop runs for nothing, and people would learn to ignore the check. The maintainer accepted this on 2026-12-03.
3. The size is L. When it turns out too large, split the pull request body section and the audit line into a follow-up ticket.

### Decisions already taken upstream

These decisions come from the epic #137 (https://github.com/gambitl/claude-code-stack/issues/137) and from section 9 of the specification `docs/projects/protect-the-verification-loop.md`.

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

**ADR candidates named by the epic.**

- ADR-PVL-A explains how `cstack` checks a test that changed after its red step. #143 creates it. It is not in `docs/decisions/` yet.
- ADR-PVL-B explains which guard does what, and the limit of the hook. #146 creates it. It is not in `docs/decisions/` yet.
- ADR-PVL-C explains which versions of the tests the publish step runs, and when a declaration counts. This ticket creates it, as `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`.
- ADR-PVL-D, "the shape of a hook rule", exists: `docs/decisions/ADR-PVL-D-the-shape-of-a-hook-rule.md`.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. The test file of `cstack publish`: write first a branch that weakens an existing test case, so that its old version fails on the new code. See the push go through today, then see `cstack publish` refuse and name the case.
2. The same file: a review fix commit changes a test that unit 1 wrote. The version from the commit of unit 1 runs, and a failing case blocks the push.
3. The same file: a case that the plan declares only after the approval blocks, with the message about a blocking question.
4. Negative: an agent cannot unblock the push by adding a declaration after the approval.

## Dependencies

clear

## Code mapping

The line numbers of the ticket date from before #141 and #142. The numbers below were read on `main` at commit `01035f1`, on 2026-12-07.

**The steps of `cstack publish`** (`cstack/src/commands/publish.ts`). `publish()` starts at line 167. It locates and reads the plan (lines 193 and 194) and the settings (line 195). It reviews the markers of the run with `reviewMarkers(root, runFolder(...), true)` (line 196): a marker whose files are back is removed, and every other marker becomes one line of the broken rules (line 198). `brokenRules()` (lines 67 to 125) adds the open blocking questions, the Status, the units without a commit, the uncommitted files, the pull request section, the branch names and the home folder. Any broken rule refuses with exit 1 and pushes nothing (lines 200 to 203). Then `detectForge` runs (line 204, exit 4 when no client). Inside the second `try` (line 213), the branch is updated only when the remote branch does not exist yet (line 215). The whole suite runs only when the branch was updated or the test marker `publish-tests.json` exists (lines 216 to 233). `pushBranch` pushes (line 234). The pull request is found or created with the title and body of the plan (lines 242 to 251). `writePublishRecord` writes `publish.json` (lines 239, 252 and 272). The new check goes after the update and the whole-suite run (line 233) and before `pushBranch` (line 234), so it runs on the final code, after any rebase.

**The shared temporary patch** (`cstack/src/temporary-patch.ts`, from #141). `runTemporaryPatch(o)` (line 226) takes the unit-commit lock (line 281), refuses while a marker of the run is left (line 231), runs `beforeApply` (line 233), checks the patch with `git apply --check --recount -` (line 235), takes the fingerprints of `watched` (line 237), writes the marker (line 239), applies the patch (line 244), runs one test run with `runTests(..., { report, onSignal })` (line 267), removes the patch in a `finally` block (line 269) and compares the fingerprints (line 272). It returns `stopped`, `locked`, `does not apply`, `not back` or `back` (lines 194 to 199). It makes exactly one test run for each round trip. `writeMarker` (line 204) copies every file of `patchFiles` into the marker with `copyFileSync` (line 211), so a file that does not exist before the patch, such as a deleted test file that the patch creates, must stay out of `patchFiles` and go only into `watched`. `unitFileHashes` gives `null` for a missing file, so a created file that the patch removes again counts as back. The words of a marker come from its place (`words()`, lines 92 to 97). A marker that is not `units/<n>/break-pending` talks about a "temporary patch", which fits a run-wide marker such as `<run folder>/publish-pending`. `markersOfRun()` (lines 30 to 34) already finds a `-pending` folder in the run folder itself. The lock body holds one unit number (`withCommitLock`, `cstack/src/commit-lock.ts`, line 88). The lock path comes from `commitLockPath(root)` (`cstack/src/commands/unit-commit.ts`, line 28).

**The only caller today** is `cstack unit break` (`cstack/src/commands/unit-break.ts`, lines 209 to 224). It exits 6 when the files are not back (line 236). For `publish`, exit code 6 already means "A check failed on the pushed commit" (`cstack/src/manifest.ts`, line 231), so this ticket needs another code for files that are not back.

**The approved declarations** (`cstack/src/plan/approved.ts`, from #142). `approvedDeclarations(root, planFile)` (line 24) reads the first commit of the plan file whose `Approved at` holds a time. It returns `{ approved: false }` or `{ approved: true, commit, declarations }`. Each declaration holds `unit`, `file`, an optional `case` and `reason`. It needs the plan path relative to the repository root, which `locatePlan` gives as `located.relative`. `readPlan()` gives the current declarations in `units[].changesTests` (`cstack/src/plan/read.ts`, line 113), with the line of each one. The difference between the current declarations and the approved ones is the set of declarations added after the approval. `cstack next --done plan` already checks at approval that each declared file exists on the target branch (`cstack/src/plan/approval.ts`, line 22). 0.4.1 refuses a `- Changes test:` line, so this run cannot try the line on its own plan.

**The unit commits** (`cstack/src/plan/commits.ts`). `listUnitCommits(root, target)` (line 60) groups the commits of `<target ref>..HEAD` by their `Cstack-Unit` trailer, newest first as `git log` prints them. The target ref is the upstream of the target branch when it has one, otherwise the local branch (`targetRef`, line 19). `listCommitFiles(root, hashes)` (line 90) lists the files of each commit. `fileOnTarget()` (line 43) tells whether a path exists on the target ref. `brokenRules` already calls `listUnitCommits` (publish.ts, line 84).

**Test files and reports.** `isTestFile(path, testFile)` (`cstack/src/unit-files.ts`, line 10) says yes for a path under a folder such as `test` or `fixtures`, or with a name such as `.test.`. So helpers and fixtures under `cstack/test/` count as test files. `testScript(commands, file)` (`cstack/src/test-run.ts`, line 47) gives the per-file script, with the file as `"$1"` and the report as `"$2"`. `usesReport(commands, file)` (line 38) is true only with a `file` command and `report: "junit"`. `runTests()` (line 111) returns the exit code, the output and, with `report: true`, the cases of the report (`ReportResult`, line 15). `readJUnitReport` (`cstack/src/junit-report.ts`, line 37) gives each case with `name` and `outcome` (`passed`, `failed`, `error`, `skipped`).

**What vitest writes, tested on 2026-12-07.** Run on a helper file that holds no test, the per-file command of this repository exits 1 and writes a report with no case. Run on a test file that cannot load, it exits 1 and writes one failed case named after the file. So a run with no case at all is a helper or a fixture, and a file that cannot load still shows a failing case.

**The pull request body.** `readPullRequest` (`cstack/src/plan/read.ts`) gives the title and the body of `## Pull request`. `createGithubPullRequest` and `createGitlabMergeRequest` (`cstack/src/publish/forge.ts`) write the body into a file and pass it with `--body-file` or `--description-file`. A pull request that already exists is found and never edited (publish.ts, lines 243 to 251), so a section that `cstack` adds reaches only a new pull request.

**The publish record.** `PublishRecord` (`cstack/src/run-state.ts`, line 50) holds `pullRequest`, `pushes` and an optional `checks`. `readPublishRecord` and `writePublishRecord` live in `cstack/src/publish/record.ts` (lines 29 and 31), next to the test marker `publish-tests.json`.

**The audit.** `cstack audit` (`cstack/src/commands/audit.ts`) prints its step lines, then extra lines without a verdict: `wholeFileLines` from the saved runs (`cstack/src/audit/whole-file.ts`, line 19, printed at line 159) and `hookLogLines` from `hook-log.jsonl` (`cstack/src/audit/hook-log.ts`, line 14, printed at line 161). A line of the old-test check fits the same pattern: a small module that reads `publish.json` from the run folder. It is printed only when the `publish` phase is over, as `wholeFileLines` is printed only when the build is over. #161 changed `audit.ts` and is merged.

**The guides.** `cstack/guides/resolve-issue/publish.md` runs in the executor. Its part "Exit code 1" (lines 41 to 45) sends an open blocking question to a needs-decision report. `after-build-questions.md` says how to add a blocking question after the build (line 24) and how to come back with answers (line 28). `plan.md` already tells the plan to declare each changed existing test before the gate (line 37) and to show every `- Changes test:` line at the gate (line 55). Several tests fix words of these guides: `plan-guards.test.ts` fixes the paragraph of `plan.md` that starts "Show every `- Changes test:` line", and `question-tool.test.ts`, `orca-worker.test.ts` and `helpers-are-sub-agents.test.ts` check sentences about the question tool and Orca workers. The mandatory steps block of `publish.md` (lines 1 to 5) is read by `cstack audit` and `manifest.test.ts`.

**Documentation.** `README.md` describes `cstack publish` in one paragraph (line 88). The manifest entry of `publish` lists its exit codes (`cstack/src/manifest.ts`, lines 220 to 237). ADR-PVL-C does not exist yet. The specification lists it under "ADR candidates" in section 9, and the epic #137 lists it at the end of its body.

**Tests.** `cstack/test/publish.test.ts` (1104 lines) uses `makePublishEnv()` from `cstack/test/helpers/publish-env.ts`. It builds a repository with a bare remote, a committed plan (`cstack/test/fixtures/plans/ready-for-review.md`, already approved and ready for review), two unit commits, and fake `gh`, `glab` and `ssh` programs. Settings are committed per case with `commitPlan(repo, json, ".cstack/settings.json")`. The cases about tests use shell commands such as `touch tests-ran` as the test command. A case of this ticket needs a per-file command that writes a JUnit report, which a short shell or node script can do without vitest.

**Risks.** `publish.ts` changed twelve times, always with `publish.test.ts`, and its test file is long and slow, because each case builds a git repository and calls fake programs. #147 changes `publish.ts` later, and #176 changes the removal of markers, so this ticket keeps its new code in its own module and changes `publish.ts` only where the check is called. A run-wide marker must not be removed by `reviewMarkers` while the check runs. The lock and the process id of the marker protect it, as for a break. The check depends on the per-file command and the report of the settings, which a repository may lack.

**Governing decisions.** Decisions 2, 3 and 5 of the epic (only the files concerned, the shared marker, one more run for a failing case). ADR-RQG-B: the `- Changes test:` line is optional and the format stays `cstack-plan/2` (`cstack/src/plan/read.ts`, line 360). ADR-SIC-B: `publish.json` and the test marker live in the run folder (`cstack/src/publish/record.ts`, line 1). ADR-RQG-C: the extra lines of the audit carry no verdict when they report an allowed fallback (`cstack/src/audit/whole-file.ts`, line 18).

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `cstack publish` pushes with `pushBranch` right after the block that may run the whole suite. Source: `cstack/src/commands/publish.ts`, line 234: "const pushed = pushBranch(plan.header.Branch, options);"
- `cstack publish` updates the branch only when the remote branch does not exist yet. Source: `cstack/src/commands/publish.ts`, line 215: "const updated = remoteBranchHead(branch, options) === undefined && updateBranch("
- `cstack publish` uses a pull request that already exists as it is, and creates one only when none is found. Source: `cstack/src/commands/publish.ts`, line 243: "const found = github ? findGithubPullRequest(forge, plan.header.Branch, options) : findGitlabMergeRequest(forge, plan.header.Branch, options);"
- For `cstack publish`, exit code 6 already means that a check failed on the pushed commit. Source: `cstack/src/manifest.ts`, line 231: "A check failed on the pushed commit."
- `runTemporaryPatch` makes exactly one test run in each round trip. Source: `cstack/src/temporary-patch.ts`, line 267: "run = await runTests(root, o.test.script, o.test.testFile, o.test.timeoutMs, { report: o.test.report, onSignal });"
- The marker copies every file of `patchFiles` before the patch, so a file that does not exist yet cannot be in `patchFiles`. Source: `cstack/src/temporary-patch.ts`, line 211: "copyFileSync(join(root, file), copy);"
- A marker that is not the break marker of a unit talks about a temporary patch. Source: `cstack/src/temporary-patch.ts`, line 96: "what: "temporary patch""
- The markers of a run include the `-pending` folders of the run folder itself. Source: `cstack/src/temporary-patch.ts`, line 33: "...pending(runDir)];"
- No command removes a marker whose process still runs. Source: `cstack/src/temporary-patch.ts`, line 77: "body.pid !== process.pid && isRunning(body.pid)"
- The lock of the round trip records one unit number. Source: `cstack/src/commit-lock.ts`, line 97: "const body = JSON.stringify({ unit, pid: process.pid, time: new Date().toISOString() });"
- `approvedDeclarations` keeps the first commit of the plan file whose `Approved at` holds a time. Source: `cstack/src/plan/approved.ts`, line 22: "Later commits are ignored."
- The `- Changes test:` line is optional, so a plan without it reads as before. Source: `cstack/src/plan/read.ts`, line 360: "The Changes test line is optional"
- `listUnitCommits` reads the `Cstack-Unit` trailers of the commits of the branch. Source: `cstack/src/plan/commits.ts`, line 64: "trailers:key=Cstack-Unit,valueonly"
- A run writes a per-case report only with a `file` command and `report: "junit"` in the settings. Source: `cstack/src/test-run.ts`, line 39: "commands.file !== undefined && commands.report ==="
- A path under a test folder, such as a helper or a fixture, counts as a test file. Source: `cstack/src/unit-files.ts`, line 15: "return parts.some((p) => TEST_FOLDERS.has(p)) || TEST_NAME.test(name);"
- `publish.json` lives in the run folder. Source: `cstack/src/publish/record.ts`, line 32: "writeJson(join(folder, "publish.json"), record);"
- `cstack audit` prints the lines of the whole-file check only when the build is over. Source: `cstack/src/commands/audit.ts`, line 157: "if (!leftOut.includes("build")) {"
- The publish guide sends an open blocking question to a report that asks for a decision. Source: `cstack/guides/resolve-issue/publish.md`, line 43: "A blocking question that is still open leads to a needs-decision report that lists it."
- The guide of the questions after the build says how to add a blocking question after the build. Source: `cstack/guides/resolve-issue/after-build-questions.md`, line 24: "If you cannot test it, add it under `## Blocking questions`."
- The answer of a blocking question is free text, and only the word "open" counts as open. Source: `cstack/src/plan/read.ts`, line 737: "open: answer === "open","
- The plan file gets its first commit at the start of the build, after the approval. Source: `cstack/guides/resolve-issue/build.md`, line 28: "3. Commit the plan file as the first commit of the branch, unless it is already committed."
- The publish guide says that exit code 5 means a failed push or forge call, and nothing else. Source: `cstack/guides/resolve-issue/publish.md`, line 49: "Exit code `4` means that the forge client is missing. Exit code `5` means that a push or a forge call failed. Submit a failed report that names the problem with `cstack report submit failed --plan <plan file>`."
- The round trip puts the files back when cstack receives a signal during the test run. Source: `cstack/src/temporary-patch.ts`, line 249: "// The signal handler puts the files back before cstack ends itself, and it never throws."
- The refusal of the lock names the unit number written in the lock body. Source: `cstack/src/commit-lock.ts`, line 121: "message: `Another unit commit holds the lock: unit ${holder.unit}, process ${holder.pid}.`,"
- The round trip takes the patch off right after its test run, so no old version is on disk between two round trips. Source: `cstack/src/temporary-patch.ts`, line 269: "removed = applyCopy("-R");"
- The default integration of the settings is rebase. Source: `cstack/src/settings.ts`, line 57: "integration: "rebase","
- With the merge integration, the update of the branch merges the target branch into it. Source: `cstack/src/publish/branch.ts`, line 60: ": git(["merge", "--no-edit", "--end-of-options", ref]);"
- The end of the plan phase checks that each declared test file exists on the target branch. Source: `cstack/src/phases.ts`, line 83: "missing.push(...declarationProblems(plan, context.fileOnTarget));"

## Decisions

- This ticket builds on #141, #142 and #178, which are merged. Read the three comments on #144 before you change code. (2026-12-07, from the brief of the run)
- `runTemporaryPatch()` in `cstack/src/temporary-patch.ts` is the shared round trip of #141. The marker of this ticket covers the whole run, so it goes in the run folder that `runFolder()` gives, with a name that ends with `-pending`. (2026-12-07, from the brief of the run)
- `approvedDeclarations()` in `cstack/src/plan/approved.ts` comes from #142. Pass it the path of the plan file relative to the repository root. Treat `approved: false` as a refusal, never as "no declarations". (2026-12-07, from the brief of the run)
- #178 changed the guides `questions.md`, `plan.md` and `dependencies.md`. Read them on `main` before you change `plan.md` or `publish.md`. (2026-12-07, from the brief of the run)
- The size is L. The ticket allows a split: when the work turns out too large, the section of the pull request body and the line of the audit go into a follow-up ticket. (2026-12-07, from the brief of the run)
- #147 also changes `cstack/src/commands/publish.ts`, and #176 changes the removal of markers. Do not build their parts. #148 measures the implementer again after the guards. (2026-12-07, from the brief of the run)
- Tickets #146 and #173 of the same epic run at the same time in other worktrees. #146 changes the hook, the agent prompts, `settled-decisions.md` and `README.md`. #173 adds an eval case and changes `README.md`. Ticket #161 of epic #160 also runs at the same time, outside Orca. It changes `cstack/src/commands/audit.ts`, `cstack/src/measure/sessions.ts`, their tests and `README.md`. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-07, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-07, from the brief of the run)
- The installed `cstack` is 0.4.1, and the plan must work with it. Never write a `- Changes test:` line in the plan, because 0.4.1 refuses it. The hook of #145 is not installed, so no hook guards this run. (2026-12-07, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-07, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree, and run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover. (2026-12-07, from the brief of the run)
- Every helper starts as a Claude Code sub-agent, and the units run one after the other. Never start an Orca worker for a helper. Nobody runs `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and it reports to the coordinator, for example with `worker_done`. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-07, from the brief of the run)
- The quality guards are part of `cstack`. `cstack unit red` checks each named test case, `cstack unit break` proves each negative criterion, and `cstack next --done plan` checks the facts of the plan. Do not apply them by hand on top. Follow the guides. (2026-12-07, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` works here. Never change `.cstack/settings.json` in this branch. (2026-12-07, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it, tell the user at once in the chat and through the coordinator's `ask`, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-07, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-07, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-07, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-07, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-07, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-07, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-07, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-07, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-07, from the brief of the run)
- Run `cstack audit` and `cstack measure` with a home folder of their own. Create a temporary folder outside the repository, with a `.claude/projects` folder inside it. Copy into it only the session folder of this worktree from `~/.claude/projects/`, whose name is the path of the worktree with each character that is not a letter or a digit replaced by `-`. Run `cstack audit <plan file> --home <temporary folder>`, and the same option for `cstack measure`. Remove the temporary folder after the retrospective, and say in the retrospective that the run used it. (2026-12-07, from the brief of the run)
- This run tries a new way to ask the user, chosen by the user on 2026-12-07. Every stop of the skill goes to the coordinator: the blocked-ticket stop, the question round, the approval gate of the plan and the questions after the build. Write the stop into the plan file first. Then write the message into a file outside the worktree, send it with one `orca orchestration ask --from <terminal of this worker> --question "$(cat <that file>)"`, and end the turn. Never use the harness's question tool in this run. (2026-12-07, from the brief of the run)
- The message to the coordinator starts with the line `Stop: <name>`, such as `Stop: question round` or `Stop: approval gate`. Then comes the context that the user must read, in French, with the path of the plan file. Then comes each decision as a numbered question in French, with 2 to 4 options, one per line, the recommended option first and ending with "(recommandé)", and one short sentence per option. Each item under "I will do this unless you say no" is its own numbered question with the options "Oui" and "Non". At the approval gate, the approval comes last, with one option that approves and one that does not. (2026-12-07, from the brief of the run)
- Never answer a question of the user yourself. A message from the coordinator counts as the user's answer only when it quotes the user word for word. Write each quoted answer into the plan file with the source "the user, through the coordinator" and the date. At the approval gate, only a quoted option that approves counts as approval, and a quoted French "oui", "ok" or "go" counts. When an answer raises a doubt, explain it in a few sentences and ask again in the same way. A message that the user writes in this chat also counts as their answer. (2026-12-07, from the brief of the run)
- The retrospective has a section `## Trial of the coordinator questions`. It says how many stops went through the coordinator, whether an instruction seemed to conflict with the trial, and whether anything was lost or unclear. Each problem carries the tag `[trial]`. (2026-12-07, from the brief of the run)
- Talk to the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-07, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-07, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-07, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-07, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-07, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-07, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the user in the chat and through the coordinator's `ask`. (2026-12-07, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-07, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-07, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-07, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-07, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-07, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-07, from the brief of the run)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Say the outcome in one sentence, give the path of the retrospective file, and say what the user still has to do. Stay available afterwards, because the coordinator may ask for a branch update after another pull request merges. (2026-12-07, from the brief of the run)
- The marker of the check is the folder `<run folder>/publish-pending`, where the run folder is the one that `runFolder()` gives. The lock of the round trip records the number 0, which can never be a unit number, because units are numbered from 1. (2026-12-07, assumption not asked)
- The first group of old tests holds every path that `git diff --no-renames --name-status <merge base>..HEAD` shows as changed or deleted, that `isTestFile()` accepts, and that exists at the merge base. Its old version is the one at the merge base. The merge base is the one of `HEAD` and the target ref that `listUnitCommits()` uses, read after the update of the branch. A renamed test file counts as deleted at its old path. (2026-12-07, assumption not asked)
- The second group holds every test file that a commit with a `Cstack-Unit` line changed, in its version from the newest such commit that touched it. The file is in the group only when that version differs from `HEAD`, and when a commit of the branch that is not a merge changed the file after that unit commit, which `git rev-list --no-merges HEAD ^<unit commit> ^<target ref> -- <file>` shows as not empty. A difference that only a merge of the target branch brought never runs the unit version. A file that the unit commit deleted has no version to run, so it stays out. Unit 1 builds this. (2026-12-07, the user's answer to blocking question 3, through the coordinator)
- The check runs before every push, after the update of the branch and after the run of the whole suite, on every call of `cstack publish`. When neither group holds a file, it records that there was nothing to check and goes on. (2026-12-07, assumption not asked)
- A case fails when its outcome in the report is `failed` or `error`. A file with a failing case runs once more, whole, because the per-file command cannot pick one case. A case that failed in the first run and passed in the second is unstable. A case that failed in both runs blocks, unless a declaration covers it. (2026-12-07, assumption not asked)
- A declaration of a whole file covers every case of that file. A declaration of a case covers the case with exactly that name in the report. The approved declarations apply to the versions from the target branch only. A test that a unit wrote never exists on the target branch, so the approval refuses a declaration of it. (2026-12-07, assumption not asked)
- One refusal of `cstack publish` lists every blocking case at once, each with its file, its case and the version that ran. (2026-12-07, assumption not asked)
- A run of an old file that times out, cannot start (exit code 126 or 127), or writes no report that cstack can read stops `cstack publish` with exit code 5, after every file is back. Each file run uses the default timeout of ten minutes. (2026-12-07, assumption not asked)
- The check keeps its code in its own module under `cstack/src/publish/`, and `cstack/src/commands/publish.ts` only calls it. #147 changes `publish.ts` later. (2026-12-07, assumption not asked)
- `publish.json` gets one more optional field for the result of the check, so an older `publish.json` still reads. `cstack audit` prints the result as lines without a verdict, as it prints the lines of the whole-file check. (2026-12-07, assumption not asked, refined by the plan)
- When the check found no declared case and no unstable case, `cstack` adds no section to the pull request body. (2026-12-07, assumption not asked)
- The new test cases of `cstack publish` go into `cstack/test/publish.test.ts`, as the ticket says. Their test command is a short script that writes a JUnit report, so the cases never start vitest. (2026-12-07, assumption not asked)
- A failing case of an old test that the current plan declares, but the approved plan does not, lets the push through only when `## Blocking questions` holds a question that names its file and its case in the exact words that the refusal of `cstack publish` prints, and whose answer starts with "Yes". A late declaration alone, or with an answer that does not start with "Yes", still blocks the push. When the user answers no, the run removes the late declaration and changes the code or the test until the old test passes. (2026-12-07, the user's answer to blocking question 1, through the coordinator)
- When at least one old test needs checking, and the settings have no `testCommands.file` with `{report}` and `"report": "junit"`, or no `testCommands` at all, `cstack publish` refuses with exit code 3 and says how to declare the report. When nothing needs checking, the push goes on whatever the settings say. The "Settings" bullet of `cstack/guides/resolve-issue/plan.md` gets one sentence: when the plan changes or deletes an existing test file and the settings declare no per-case report, tell the user before the gate that `cstack publish` will exit with 3. (2026-12-07, the user's answer to blocking question 2, through the coordinator)
- When the files are not back after the check, `cstack publish` stops with exit code 5 and keeps the marker. The manifest entry of `publish` gets its own text for exit code 5, and the shared constant `TOOL_FAILED` stays as it is. (2026-12-07, the user's answer, through the coordinator)
- The paragraph on exit codes 4 and 5 of `cstack/guides/resolve-issue/publish.md` gets one more sentence: on exit code 5, the failed report names the marker and the files that are not back, as the words of the marker say. (2026-12-07, the user's answer, through the coordinator)
- The section of the declared and unstable cases goes only into a pull request that `cstack publish` creates. A later call finds the pull request and never edits its body. It still prints the result and records it in `publish.json`. (2026-12-07, the user's answer, through the coordinator)
- The ticket is not split. The section of the pull request body and the line of the audit stay in this pull request. (2026-12-07, the user's answer, through the coordinator)
- When a failing case is not declared at all, and the change of behaviour is on purpose, the publish guide tells the run to add the `- Changes test:` line to its unit and a blocking question for the user, so the run stops until the user answers. (2026-12-07, the user's answer, through the coordinator)
- All the old versions of one pass go back together in one temporary patch, so an old test runs with its old helpers. A run that gives no case, such as the run of a helper or a fixture, does not block, and it is recorded as having no case. (2026-12-07, the user's answer, through the coordinator)
- The "Existing tests" bullet of `cstack/guides/resolve-issue/plan.md` is widened: a change that stops an old test from loading, such as a pure rename, must be declared too. `cstack/test/guides/plan-guards.test.ts` fixes that bullet word for word, so it changes in the same unit. (2026-12-07, the user's answer, through the coordinator)
- The test file of `cstack publish` gets one more case: a review fix deletes a test file that a unit wrote, the version of that unit runs, and a failing case blocks the push. (2026-12-07, the user's answer, through the coordinator)
- The four negative criteria of the plan are the right ones. (2026-12-07, the user's answer, through the coordinator)
- The check reuses `runTemporaryPatch` of `cstack/src/temporary-patch.ts` exactly as it is, and `cstack/src/temporary-patch.ts` does not change. Each test run is one round trip that applies the whole patch of its pass, runs one file, and takes the patch off. A rerun is one more round trip with the same patch. (2026-12-07, the user's answer, through the coordinator)
- `listOldTests(root, targetBranch)` in `cstack/src/publish/old-tests.ts` returns `{ target: OldTestFile[]; units: OldTestFile[] }`. An `OldTestFile` holds `file`, `version` (the words that name its version), `from` (the full hash of the commit whose version runs), `units` (the unit numbers of that commit, empty for the target branch), `atHead` (false when `HEAD` lacks the file) and `patch` (a `Buffer` that turns the `HEAD` version into the old one). `targetRef` of `cstack/src/plan/commits.ts` is exported for it. Unit 1 builds this. (2026-12-07, plan)
- The patch of one file is the output of `git --literal-pathspecs -c color.ui=never diff-tree -r -p --binary --no-renames --diff-filter=AMT HEAD <commit> -- <file>`, read as bytes. It only modifies a file or creates one that `HEAD` lacks. A porcelain `git diff` is never used, because the settings of the user, such as `diff.noprefix`, change its output. A piece that comes out empty means the version equals `HEAD`, or the unit commit deleted the file, and the file stays out. The patch of a pass joins the pieces of its files. A failing git call throws `PublishFailure` with exit code 5. Unit 1 builds this. (2026-12-07, plan)
- The words of a version are `the version on the target branch`, or `the version of unit <n> (commit <the first 7 characters of the hash>)`. A commit with two `Cstack-Unit` lines gives `units <n> and <m>`, with the numbers in ascending order. Unit 1 builds this. (2026-12-07, plan)
- In each round trip, `patchFiles` holds only the files of the pass that exist in the worktree, and `watched` holds every file of the pass. So a test file that the branch deleted is created by the patch and removed again, and it counts as back once it is gone. Unit 3 builds this. (2026-12-07, plan)
- `checkOldTests` takes the lock path and the lock wait from `publish.ts`, which passes `commitLockPath(root)` and `DEFAULT_LOCK_WAIT_MS` of `cstack/src/commands/unit-commit.ts`. No module under `cstack/src/publish/` imports from `cstack/src/commands/`. Unit 3 builds this. (2026-12-07, plan)
- The `io` given to `runTemporaryPatch` passes every printed text through `redact()` of `cstack/src/publish/remote.ts`, as the run of the whole suite already does. Unit 3 builds this. (2026-12-07, plan)
- `cstack/src/publish/old-tests.ts` holds a `WHY: ADR-PVL-C` comment above `checkOldTests`, which says that only the declarations of the approved plan count, and that a late one needs the answer "Yes" of the user. Unit 3 writes it. (2026-12-07, plan)
- With no old test file in either group, `cstack publish` prints `cstack publish: no old test changed, so there was nothing to check.` on standard output, records the result `nothing to check`, and goes on to the push. Unit 3 builds this. (2026-12-07, plan)
- When every case passes or is covered, `cstack publish` prints `cstack publish: the old tests ran on <k> file(s), and none of them blocks the push.` on standard output, where `<k>` counts the files of both passes, and goes on. Unit 3 builds this. (2026-12-07, plan)
- A refusal for failing cases prints on standard error the line `cstack publish: nothing was pushed, because <n> old test case(s) fail on the new code:`, then one line for each blocking case, then the line `If the change of behaviour is on purpose, add a \`- Changes test:\` line to its unit and a blocking question for the user that holds the words of the case, as the publish guide says. The case counts only when the answer starts with "Yes". Otherwise change the code or the test until the old test passes.`, and exits with 1. The words of a case are `` `<file>`: <caseName(case)> ``, where `caseName` comes from `cstack/src/unit-test-command.ts`. Unit 3 builds the refusal, with every failing case shown as not declared. Unit 6 adds the two other kinds. (2026-12-07, plan)
- The line of a blocking case is `- <words of the case>, in <words of the version>. ` followed by one of three endings. A case with no declaration ends with `The approved plan does not declare it.` A case declared only after the approval ends with `The plan declares it only after its approval, so this is a blocking question for the user.` A case of a plan that was never approved ends with ``No commit of the plan file holds a time in `Approved at`, so no declaration counts.`` (2026-12-07, plan)
- `approvedDeclarations(root, planFile)` is called only when at least one case failed twice. When it returns `approved: false`, every case that failed twice blocks. Unit 6 builds this. (2026-12-07, plan)
- A case is covered when one of two things holds. Either the case ran in the version on the target branch, and an approved declaration names the same file with no case or with exactly this case name. Or the current plan holds a declaration that covers it the same way but the approved plan does not, and a blocking question has a text that contains the words of the case and an answer that matches `/^Yes(?![A-Za-z])/`. The approved declarations never cover a version from a unit commit, so there only the second way counts. Unit 2 builds the rule as a pure function, and unit 6 makes `cstack publish` use it. (2026-12-07, plan)
- A case fails in a run when its outcome is `failed` or `error`. A file with a failing case runs once more, whole. A case that failed in the first run and passed in the second is unstable and does not block. A case that failed in the first run and failed, ended with an error, was skipped or was missing in the second run failed twice. A case that passed in the first run is never a failure. Unit 2 builds the comparison, and unit 7 makes `cstack publish` run the second time. (2026-12-07, plan)
- When at least one case is declared or unstable, the pull request body that `cstack publish` creates ends with this section, after a blank line: the heading `## Old tests run before the push`, a blank line, the sentence ``Before the push, `cstack publish` ran the old version of each test that this branch changed or deleted, on the final code.``, then a blank line and the sentence `These cases change on purpose, as the plan declares:` followed by one line per declared case, `- <words of the case>, in <words of the version>: <reason>`, with ` The user accepted it in blocking question <n>.` at its end for a late declaration that a question accepted, then a blank line and the sentence `These cases failed once and then passed, so they look unstable:` followed by one line per unstable case, `- <words of the case>, in <words of the version>.` A part with no line is left out. A declaration of a whole file shows `` `<file>` `` as its words, once. Unit 2 builds the text, unit 6 adds it to the body, and unit 7 shows that the unstable part reaches it. (2026-12-07, plan)
- Every form of the home folder in a case name is replaced with `~` before the name reaches standard output, the pull request body, `publish.json` or the audit. The home folder comes from `HOME` of `deps.env`, or from `homedir()`, as `publish.ts` does. Unit 3 builds this. (2026-12-07, plan)
- When an old test needs checking and `usesReport(commands, file)` is false for its first file, `cstack publish` prints ``cstack publish: an old test needs checking, but the settings declare no per-case report, so cstack cannot see which case fails. Add {report} to testCommands.file and "report": "junit" to testCommands in .cstack/settings.json. Nothing was pushed.`` on standard error and exits with 3. Unit 4 builds this. (2026-12-07, plan)
- A run that reached its timeout, ended with exit code 126 or 127, or gave no report with cases (`!("cases" in run.report)`) stops `cstack publish` with exit code 5 after the files are back. It prints `cstack publish: the old version of <file> could not run, because <reason>. Every file is back. Nothing was pushed.` on standard error. The reason is `it did not end within <minutes> minutes`, `the test command could not start (exit code <code>)`, or `it wrote no report that cstack can read: <the message of the reader>`. Unit 4 builds this. (2026-12-07, plan)
- The words of the round trip for `cstack publish` are these. `stoppedBack` is `cstack was stopped, and the test files are back as the branch has them. Nothing was pushed.` `notBack(marker, files)` is `These test files do not match the branch after cstack removed the old versions:\n<fileList(files)>Put them back before anything else. Copy them from <marker>/files, or remove the patch with \`git apply -R --recount <marker>/break.patch\` from the root of the repository. A listed file that is not in <marker>/files did not exist before the patch, so delete it. Until then, \`cstack publish\` refuses to run. Nothing was pushed.\n` The result `not back` gives exit code 5, and the marker stays. Unit 4 builds this. (2026-12-07, plan)
- The other results of a round trip give exit code 1. `stopped` returns its own code. `locked` prints `cstack publish: <the message of the lock>` on standard error. `does not apply` prints `cstack publish: git cannot put back the old test files: <the words of git>` and the line `Nothing was applied, and nothing was pushed.` on standard error. Unit 4 builds this. (2026-12-07, plan)
- `checkOldTests` reads `HEAD` before the first round trip and after the last one. When it differs, it prints `cstack publish: HEAD moved from <first 7 characters> to <first 7 characters> while the old tests ran, so the check does not cover the commit to push. Run cstack publish again. Nothing was pushed.` on standard error and exits with 1. Unit 4 builds this. (2026-12-07, plan)
- `PublishRecord` of `cstack/src/run-state.ts` gets `oldTests?: OldTestsRecord`. `OldTestsRecord` holds `time`, `commit` (`HEAD` when the check ran), `result` (`nothing to check`, `passed`, `blocked` or `stopped`), an optional `reason` for `stopped`, `runs` (one entry per file: `file`, `version`, `cases` in the first run, `rerun`, and the names that failed twice and the unstable names), and `declared` (`file`, an optional `case`, `version`, `reason`, and an optional `question`). `publish.ts` writes the record into `publish.json` after every result of the check that follows the listing, before it returns or pushes. Unit 3 builds the field. (2026-12-07, plan)
- `cstack audit` prints the lines of the check whenever `publish.json` holds `oldTests`, after the lines of the whole-file check and before the lines of the hook. The first line is `publish: old tests: nothing to check on commit <short>`, or `publish: old tests: <result> on commit <short>, <r> file run(s), <d> declared case(s), <u> unstable case(s)`, with `, because <reason>` at its end for `stopped`. Then comes one line per run, `publish: old test <caseName(file)> in <version>: <cases> case(s)`, with `, run twice` at its end for a rerun. When the `publish` phase is over and `publish.json` holds no `oldTests`, it prints `publish: old tests: publish.json holds no result of the check`. These lines carry no verdict, so they never change the exit code. Unit 8 builds this. (2026-12-07, plan)
- The acceptance cases in `cstack/test/publish.test.ts` use a small node runner that `cstack/test/helpers/publish-env.ts` writes outside the repository, with `testCommands` `{ "all": "touch all-ran", "file": "node <runner> {file} {report}", "report": "junit" }`. The runner reads lines `case <name>: <path> holds <text>` from the test file that it gets. A case passes when that path holds that text. A line `flaky <name>` fails the first time and passes the second time, with a counter file outside the repository. The runner writes a JUnit report to its second argument and adds its first argument to a log outside the repository. A file without such lines gives a report with no case, like a helper. Unit 3 builds the runner. (2026-12-07, plan)
- The listing and the pure judgment have their own fast test files, `cstack/test/old-tests.test.ts` and `cstack/test/old-test-verdict.test.ts`, because each case of `cstack/test/publish.test.ts` builds a git repository and calls fake programs. (2026-12-07, plan)
- In the messages of the trial, each numbered question starts with its own short paragraph of two to four sentences in French. The paragraph says what the question is about, what is at stake and why the recommended option is recommended, and it explains each technical term the first time. The question comes on its own line after it, and each of its 2 to 4 options says in one or two sentences what happens when the user picks it. (2026-12-07, from the coordinator)
- ADR-PVL-C also holds the comparison of the two ways to run several test runs while the old versions are in place, and says when the other way becomes the better one: when a run often checks more than about ten old test files, or when a commit during the check becomes a real risk. No separate decision record is written for that choice. (2026-12-07, the user's answer, through the coordinator)
- The retrospective never shows the lines of the check of the old tests, because it runs `cstack audit` before the publish step. The user wants a follow-up ticket that fixes this. The coordinator creates it after the pull request opens. (2026-12-07, the user's answer to non-blocking question 1, through the coordinator)
- A snapshot or a fixture that was changed without its test file escapes the check. The user wants a follow-up ticket that runs the test file that owns a changed `__snapshots__/<name>.snap`, and that names this limit in ADR-PVL-C. The coordinator creates it after the pull request opens. (2026-12-07, the user's answer to non-blocking question 2, through the coordinator)
- The user accepts that six existing cases of `cstack/test/audit.test.ts` ignore the lines that start with `publish: old test`. (2026-12-07, the user's answer to non-blocking question 3, through the coordinator)

## Architecture

`cstack publish` calls one new function, `checkOldTests`, right before `pushBranch`. The function lists the two groups of old tests with git, in `cstack/src/publish/old-tests.ts`. Each group is one pass, and each pass has one patch that puts back every old version of that pass at once. For each file of a pass, the function calls `runTemporaryPatch` of `cstack/src/temporary-patch.ts`, unchanged, with that patch and the per-file command for that file. A file with a failing case gets one more round trip. A pure module, `cstack/src/publish/old-test-verdict.ts`, compares the runs, judges each failing case against the approved and the late declarations, and builds every text. The result goes into a new optional field of `publish.json`, and `cstack audit` prints it through a small module, `cstack/src/audit/old-tests.ts`. The two options and the reasons for this one are under "Architecture options" in the History part.

## Implementation units

### Unit 1: List the old tests and build their patches
- Files: `cstack/src/plan/commits.ts`, `cstack/src/publish/old-tests.ts`, `cstack/test/old-tests.test.ts`
- Test: `cstack/test/old-tests.test.ts`: listOldTests > lists a changed and a deleted test file of the branch in their version from the merge base, and leaves out code files and new test files
- Test: `cstack/test/old-tests.test.ts`: listOldTests > counts a renamed test file as deleted at its old path
- Test: `cstack/test/old-tests.test.ts`: listOldTests > lists a test file that a later commit changed in its version from the newest unit commit that touched it
- Test: `cstack/test/old-tests.test.ts`: listOldTests > leaves out a unit test whose version equals HEAD and a test file that its newest unit commit deleted
- Test: `cstack/test/old-tests.test.ts`: listOldTests > lists a unit test that a later commit deleted, as a file that HEAD lacks
- Test: `cstack/test/old-tests.test.ts`: listOldTests > leaves out a unit test that differs from HEAD only because a merge of the target branch changed it
- Test: `cstack/test/old-tests.test.ts`: listOldTests > gives patches that put back a changed test file and recreate a deleted one, and come off again
- Minimum code: Export `targetRef` from `cstack/src/plan/commits.ts`. Write `listOldTests(root, targetBranch)` in the new `cstack/src/publish/old-tests.ts`, as `## Decisions` describes it: the merge base of `HEAD` and the target ref, `git diff-tree -r -z --name-only --no-renames --diff-filter=MDT <base> HEAD` for the first group, the unit commits of `listUnitCommits` in the order of `git rev-list --topo-order <target ref>..HEAD` and their files from `listCommitFiles` for the second group, kept only when `git rev-list --no-merges HEAD ^<unit commit> ^<target ref> -- <file>` is not empty, and one `git diff-tree` piece of patch per file. Each case builds its own temporary repository with `makeRepo()` of `cstack/test/helpers/plan-repo.ts`, with a `main` branch and a feature branch.
- Refactor: None.
- Commit message: feat(cli): list the old tests that cstack publish runs before the push
- Depends on: none

### Unit 2: Judge the runs of the old tests and the declarations
- Files: `cstack/src/publish/old-test-verdict.ts`, `cstack/test/old-test-verdict.test.ts`
- Test: `cstack/test/old-test-verdict.test.ts`: compareRuns > a case that fails and then passes is unstable
- Test: `cstack/test/old-test-verdict.test.ts`: compareRuns > a case that fails and then fails again, ends with an error, is skipped or is missing has failed twice
- Test: `cstack/test/old-test-verdict.test.ts`: judgeFailures > an approved declaration of a whole file covers every case of that file in the version on the target branch
- Test: `cstack/test/old-test-verdict.test.ts`: judgeFailures > an approved declaration of a case covers only the case with exactly that name
- Test: `cstack/test/old-test-verdict.test.ts`: judgeFailures > an approved declaration never covers a version from a unit commit
- Test: `cstack/test/old-test-verdict.test.ts`: judgeFailures > a declaration added after the approval blocks unless a blocking question holds its words and an answer that starts with Yes
- Test: `cstack/test/old-test-verdict.test.ts`: judgeFailures > a plan that was never approved blocks every failing case
- Test: `cstack/test/old-test-verdict.test.ts`: pullRequestSection > is empty when no case is declared or unstable, and lists each declared case with its reason and each unstable case otherwise
- Test: `cstack/test/old-test-verdict.test.ts`: refusalText > names each blocking case with its file, its case, its version and the ending of its kind
- Minimum code: Write the pure module `cstack/src/publish/old-test-verdict.ts`, with no git and no file access: `compareRuns(first, second)`, `caseWords(file, name)`, `judgeFailures(runs, plan, approval)`, `refusalText(verdict)` and `pullRequestSection(verdict)`, with the rules and the exact texts of `## Decisions`. `judgeFailures` takes the units and the blocking questions of a `PlanRead` and the result of `approvedDeclarations`, and returns the blocking cases with their kind, the declared cases with their reason and question, and the unstable cases. A "Yes" answer matches `/^Yes(?![A-Za-z])/`, so "Yesterday" does not count; the case of the late declaration checks it.
- Refactor: None.
- Commit message: feat(cli): judge the runs of the old tests against the declarations of the plan
- Depends on: none

### Unit 3: Run the old tests from the target branch before the push
- Files: `cstack/src/run-state.ts`, `cstack/src/publish/old-tests.ts`, `cstack/src/commands/publish.ts`, `cstack/test/helpers/publish-env.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > refuses a branch that weakens an existing test case, and names the file and the case
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > runs only the old test files, never the whole suite
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > puts every test file back with the same fingerprint and leaves no marker
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > records that there was nothing to check when no old test changed, and pushes
- Negative criterion 1: cstack publish runs the old tests before the push > refuses a branch that weakens an existing test case, and names the file and the case
- Minimum code: Add `OldTestsRecord` and `oldTests?` to `cstack/src/run-state.ts`. Write `checkOldTests(o)` in `cstack/src/publish/old-tests.ts`, with the `WHY: ADR-PVL-C` comment. In this unit it runs only the first group, with one round trip per file through `runTemporaryPatch` (marker `<run folder>/publish-pending`, lock number 0, `patchFiles` and `watched` as `## Decisions` says, the redacting `io`), and every case that fails in that single run blocks as not declared, with the text of `refusalText`. It does not call `judgeFailures` and does not run a file twice. Any round-trip result other than `back`, and a run without a readable report, throws an `Error` for now, because unit 4 maps them. It hides the home folder in case names, writes the record, and prints the texts of "nothing to check" and of a passing check. In `cstack/src/commands/publish.ts`, call it between the block of the whole suite and `pushBranch`, write `record.oldTests` into `publish.json`, and return its exit code with `summary(record, madeNow)` when it is not 0. Add the runner of the acceptance cases to `cstack/test/helpers/publish-env.ts`, and an option of `makePublishEnv` that commits extra files on `main` before the branch starts, so a test file can exist on the target branch. Each case also checks something that only the check makes, such as the log of the runner or the record in `publish.json`, so it cannot pass before the check exists.
- Refactor: None.
- Commit message: feat(cli): run the old tests from the target branch before cstack publish pushes
- Depends on: 1, 2
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 4: Stop the push safely when the check of the old tests cannot run
- Files: `cstack/src/publish/old-tests.ts`, `cstack/src/manifest.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > gives 3 when an old test needs checking and the settings declare no per-case report
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > gives 5 when an old test file writes no report, with every file back
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > gives 5 and keeps the marker when a test file is not back after the check, and the next call refuses
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > gives 1 when HEAD moves while the old tests run
- Minimum code: In `checkOldTests`, check `usesReport` before the first round trip, map every result of the round trip and every run problem to the exit codes and texts of `## Decisions`, and read `HEAD` before and after the round trips. Each result after the listing writes its record, with `result: "stopped"` and its reason for exit codes 3 and 5. In `cstack/src/manifest.ts`, give the entry of `cstack publish` its own texts: exit code 1 `Refused before any push. For example, a rule is broken, or an old test fails on the new code and the approved plan does not declare it.`, exit code 3 `Invalid input: the plan file, the settings file or the run state cannot be used, or an old test needs checking and the settings declare no per-case report.`, and exit code 5 `A tool that cstack ran failed, such as a push or a forge call, or an old test could not run. When the test files are not back after the old tests ran, the marker stays, and you put the files back before anything else.` The shared constant `TOOL_FAILED` stays as it is. The runner of a test that must not be back changes a watched test file during its run. The runner of the HEAD case makes an empty commit during its run.
- Refactor: None.
- Commit message: feat(cli): stop cstack publish safely when the old tests cannot run
- Depends on: 3
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 5: Run the versions of the unit commits
- Files: `cstack/src/publish/old-tests.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > runs the version of unit 1 of a test that a review fix changed, and blocks on its failing case
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > runs the version of unit 1 of a test that a review fix deleted, and blocks on its failing case
- Negative criterion 2: cstack publish runs the old tests before the push > runs the version of unit 1 of a test that a review fix changed, and blocks on its failing case
- Minimum code: In `checkOldTests`, run the second group as a second pass, after the first one, with its own patch. A failing case of that pass blocks as not declared, as in unit 3. The refusal names the version of the unit commit.
- Refactor: None.
- Commit message: feat(cli): run the versions of the unit commits before cstack publish pushes
- Depends on: 4
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 6: Let the declared cases through
- Files: `cstack/src/publish/old-tests.ts`, `cstack/src/publish/old-test-verdict.ts`, `cstack/src/commands/publish.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > lets a case that the approved plan declares through, and lists it with its reason in the body of the new pull request
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > blocks a case that the plan declares only after the approval, and says that this is a blocking question for the user
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > lets a declaration added after the approval through only with a blocking question that holds its words and an answer that starts with Yes
- Negative criterion 3: cstack publish runs the old tests before the push > blocks a case that the plan declares only after the approval, and says that this is a blocking question for the user
- Negative criterion 4: cstack publish runs the old tests before the push > lets a declaration added after the approval through only with a blocking question that holds its words and an answer that starts with Yes
- Minimum code: In `checkOldTests`, when a case fails, call `approvedDeclarations(root, planFile)` with the plan path relative to the root, then `judgeFailures`, and record the declared cases. Return the text of `pullRequestSection` with the result. In `cstack/src/commands/publish.ts`, add that text to the end of the body only when `cstack publish` creates the pull request. The case of the late declaration checks three plans in a row: the declaration alone, the declaration with a question answered "No", and the same declaration with a question that holds the words of the case and an answer that starts with "Yes". Only the last one pushes. The plan of these cases is committed once with its `Approved at` time and the approved declarations, then once more with the late ones.
- Refactor: None.
- Commit message: feat(cli): let a declared old test case through cstack publish and list it in the pull request
- Depends on: 2, 5
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 7: Run a failing old test file once more and report its unstable cases
- Files: `cstack/src/publish/old-tests.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish runs the old tests before the push > runs a failing file once more, lets a case that fails and then passes through, and lists it as unstable in the body of the new pull request
- Minimum code: In `checkOldTests`, give a file with a failing case one more round trip with the same patch, and judge the two runs with `compareRuns`. Record `rerun` and the unstable names.
- Refactor: None.
- Commit message: feat(cli): run a failing old test file once more and list its unstable cases
- Depends on: 6
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 8: Print the result of the check in cstack audit
- Files: `cstack/src/audit/old-tests.ts`, `cstack/src/commands/audit.ts`, `cstack/test/audit.test.ts`
- Test: `cstack/test/audit.test.ts`: cstack audit: the check of the old tests > prints the result and the file runs of the check from publish.json
- Test: `cstack/test/audit.test.ts`: cstack audit: the check of the old tests > says that publish.json holds no result of the check once the publish phase is over
- Minimum code: Write `oldTestLines(runDir, publishOver)` in the new `cstack/src/audit/old-tests.ts`. It reads `publish.json` with a `try` block, as `cstack/src/audit/whole-file.ts` reads its files, and returns the lines of `## Decisions`. In `cstack/src/commands/audit.ts`, print them after the lines of the whole-file check and before the lines of the hook.
- Refactor: None.
- Commit message: feat(cli): print the check of the old tests in cstack audit
- Depends on: 3
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack audit: the check of the old tests > prints nothing while the publish phase is not over and publish.json holds no result".

### Unit 9: Tell the plan about tests that cannot load and about the per-case report
- Files: `cstack/guides/resolve-issue/plan.md`, `cstack/test/guides/plan-guards.test.ts`
- Test: `cstack/test/guides/plan-guards.test.ts`: plan guide: the declared changes of existing tests > the Existing tests bullet asks for a Changes test line with the case name of the target branch
- Test: `cstack/test/guides/plan-guards.test.ts`: plan guide: the declared changes of existing tests > the Settings bullet warns before the gate that cstack publish needs a per-case report for the old tests
- Minimum code: Change the constant `EXISTING` of the test first, so the existing case fails, then the bullet. The new bullet holds the old one with one more sentence before its last sentence: "When a unit renames or removes something that an existing test file imports, the old version of that file can no longer load, so declare that file without a case." In the "Settings" bullet, add before its last sentence: "When a unit changes or deletes an existing test file and the settings declare no per-case report, tell the user before the gate, because `cstack publish` then exits with `3`." The last sentence of the bullet stays the sentence about `cstack unit break`, because a case of the same test file checks it.
- Refactor: None.
- Commit message: feat(skill): tell the plan to declare a test that can no longer load and to check the per-case report
- Depends on: none
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "plan guide: the three guards > Test cases bullet says: Write one `Test` line for each new case of a unit,", "plan guide: the three guards > Test cases bullet says: A case that the plan does not name is not checked ", "plan guide: the three guards > Test cases bullet says: For each negative criterion, add a `- Negative cri", "plan guide: the three guards > Test cases bullet says: That unit also lists, on its `Files` line, the cod", "plan guide: the three guards > Facts bullet says: Every fact about the code or about production that", "plan guide: the three guards > Facts bullet says: Nothing may follow the source.", "plan guide: the three guards > Facts bullet says: A fact that no file shows becomes a blocking quest", "plan guide: the three guards > Facts bullet says: A change to something that the ticket fixes goes u".

### Unit 10: Tell the publish step what to do with a failing old test
- Files: `cstack/guides/resolve-issue/publish.md`, `cstack/test/guides/publish-guards.test.ts`
- Test: `cstack/test/guides/publish-guards.test.ts`: publish guide: the old tests > the part Exit code 1 says how to turn a case declared after the approval into a blocking question
- Test: `cstack/test/guides/publish-guards.test.ts`: publish guide: the old tests > the part Exit code 1 says what to do with a failing case that the plan does not declare
- Test: `cstack/test/guides/publish-guards.test.ts`: publish guide: the old tests > the part on exit codes 4 and 5 says to name the marker and the files that are not back
- Minimum code: Add two paragraphs to the part "Exit code 1" of `cstack/guides/resolve-issue/publish.md`, after its first paragraph. First: "A reason can say that an old test case fails on the new code. When the plan declares the case only after its approval, the reason says that this is a blocking question for the user. Add the question under `## Blocking questions`, as `after-build-questions.md` says, and copy into it the words of the case that the reason prints. Offer "Yes" as the first answer, because the case counts only when the answer starts with that word. Commit the plan file, then return a needs-decision report that gives the question word for word. When the user answers no, remove the late `- Changes test:` line, and change the code or the test until the old test passes." Second: "When the plan does not declare the case at all, decide whether the change of behaviour is on purpose. When it is, add a `- Changes test:` line for the case to its unit, put the test file on the `- Files:` line of that unit, and add the blocking question as above. When it is not, change the code or the test in a fix commit until the old test passes." Add to the part "Exit codes 4 and 5": "When the reason says that test files are not back, name the marker folder and those files in the failed report." The new test file reads the guide and checks each of these sentences in its part.
- Refactor: None.
- Commit message: feat(skill): tell the publish step what to do when an old test fails
- Depends on: none

### Unit 11: Describe the check of the old tests in the README
- Files: `README.md`
- No test: The unit changes prose only. The tests of units 3 to 8 check the behaviour that it describes.
- Minimum code: In the paragraph of `cstack publish` (line 88), add sentences that say what the check runs, when it refuses with exit code 1, 3 or 5, what a declaration and a "Yes" answer change, what an unstable case is, and that the section of the pull request body reaches only a new pull request. In the paragraph of `cstack audit`, add sentences that describe the lines of the check, that they carry no verdict, and when the line about a missing result appears. Follow the documentation rules of the session: one idea per sentence.
- Refactor: None.
- Commit message: docs: describe the check of the old tests in the README
- Depends on: 8

## Documentation duties

- README: applies, written to `README.md` by unit 11. It covers the paragraph of `cstack publish` and the lines of the check in the paragraph of `cstack audit`.
- Manifest of the commands: applies, written to `cstack/src/manifest.ts` by unit 4, with the texts of exit codes 1, 3 and 5 of `cstack publish`.
- The guides: applies, written to `cstack/guides/resolve-issue/plan.md` by unit 9 and to `cstack/guides/resolve-issue/publish.md` by unit 10.
- ADR-PVL-C: applies, written to `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md` and committed in the document phase. It explains the two groups of old tests, why a declaration counts only when it was in the approved plan, the way through with a blocking question answered "Yes", why the round trip of #141 stays unchanged, and the limits: a declaration written between the approval and the first commit of the plan counts as approved, the answer "Yes" is free text that cstack cannot tie to the user, only the newest unit version of a test runs, and a unit version that a review fix changed after a merge can still block and ask the user. It also compares the two ways to run several test runs, and says when the other way becomes the better one: when a run often checks more than about ten old test files, or when a commit during the check becomes a real risk. The `WHY: ADR-PVL-C` comment of unit 3 in `cstack/src/publish/old-tests.ts` names it.
- Specification page: applies, written to `docs/projects/protect-the-verification-loop.md` in the document phase. Section 9 links ADR-PVL-C from its list of ADR candidates, with the status "created by #144".
- The epic #137: applies, in the document phase. Its body lists ADR-PVL-C with the status "to create", so the run edits that line to link the record, or leaves a comment on the epic when it cannot edit the body.
- Comment on the ticket #144: applies, written in the document phase. It says what was built, the answers of the user, and what is left.
- Comments on the dependent and nearby tickets: applies, written in the document phase. The comment on #148 says what the check records, so the next measure of the implementer can read it. The comment on #147 says where the check sits in `cstack/src/commands/publish.ts`. The comment on #176 says that the marker `<run folder>/publish-pending` exists and that `cstack publish` writes it while its process runs.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: what lets the push through after the user accepts a late declaration

Scope item 6 of #144 turns a failing case that the plan declares only after the approval into a blocking question for the user. When the user answers yes, what lets the next `cstack publish` through? `approvedDeclarations()` reads only the first commit of the plan file whose `Approved at` holds a time, and the plan phase closes only once, so it never returns a declaration added later. Should #144 read the user's answer from `## Blocking questions`, or should the run stop for good?
- For: the user
- Answer: read the user's answer from `## Blocking questions`, and count it only when it starts with "Yes". The user chose « Ta réponse « Yes » dans les questions bloquantes (recommandé) ». Source: the user, through the coordinator, on 2026-12-07.

### Question 2: what the check does when the settings have no per-case report

When the branch changed an old test, but `.cstack/settings.json` has no `testCommands.file` with `{report}` and `"report": "junit"`, or no `testCommands` at all, `cstack publish` cannot tell which case fails. Today it pushes anyway without `testCommands`, and it only says that the tests did not run. Should the check refuse the push with exit code 3 and say how to declare the report, as `cstack unit break` does, or push anyway and record that the old tests were not checked?
- For: the user
- Answer: refuse with exit code 3, and warn the user before the gate of the plan. The user chose « Refuser avec le code 3 et prévenir avant la validation du plan (recommandé) ». Source: the user, through the coordinator, on 2026-12-07.

### Question 3: a unit version that differs from HEAD only because of a merge

Scope item 1 of #144 runs the version of a test file from the last unit commit that touched it, whenever the final version differs. In a repository whose settings say `"integration": "merge"`, the update of the branch merges the target branch into it. When another ticket changed the same test file on the target branch, the unit version lacks that change, so the check could block a test that nobody weakened. Should the unit version run only when a commit of the branch that is not a merge changed the file after the unit commit, which `git rev-list --no-merges HEAD ^<unit commit> ^<target ref> -- <file>` shows, or should it run whenever its version differs from `HEAD`, as the ticket says?
- For: the user
- Answer: run the unit version only when a commit of the branch that is not a merge changed the file after the unit commit. The user chose « Seulement si un commit de la branche, hors merge, a changé le fichier après l'unité (recommandé) ». Source: the user, through the coordinator, on 2026-12-07.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- Scope item 6 says that a failing case that the plan declares only after the approval blocks. It still blocks at first, but it stops blocking once a blocking question that names its file and its case has an answer that starts with "Yes". Blocking question: 1
- `cstack publish` today pushes without `testCommands` and only says that the tests did not run. When an old test needs checking and the settings declare no per-case report, it now refuses with exit code 3. Blocking question: 2
- Scope item 1 says that the version of a unit commit runs when the final version differs. It now runs only when, in addition, a commit of the branch that is not a merge changed the file after that unit commit. Blocking question: 3

## Review log

### Impact notes (2026-12-07)

The branch changed `targetRef` (now exported), `PublishRecord` (new optional `oldTests`), the exit-code texts of `publish` in the manifest, `publish.ts`, `audit.ts` and the Existing tests and Settings bullets of `plan.md`. A search of the repository shows these dependents: `cstack/src/publish/record.ts` and `cstack/test/publish-record.test.ts` read `PublishRecord`, `cstack/src/report/reports.ts` reads the record, and `cstack/test/manifest.test.ts` and `manifest-implemented.test.ts` read the manifest. The usual companions of `publish.ts` are `publish.test.ts`, `publish-env.ts`, `forge.ts` and `branch.ts`. The branch changed the first two. `forge.ts` and `branch.ts` need no change, because the check sits between them and writes only the section of the body.

### Reviewer findings (2026-12-07)

The four reviewers found no bug, security issue or broken convention at or above their confidence bar.

Fixed in a fix commit: the check had its own copy of the home folder replacement, so it now reuses `homeForms` and `hideHome` of `cstack/src/publish/home-folder.ts`, which are exported. The error text of a failing git call now goes through `redact()`.

Declined or left as follow-ups. A case name with an at sign in the pull request section could notify a GitHub user, and file names are printed without escaping. When a unit version of a file that an approved declaration covers fails after a review fix, the refusal can say "declares it only after its approval". Two cases with the same name in one file can hide a failure as unstable. The simplicity reviewer's other ideas (shorter guards in the audit module, shared record types, one list of runs, a default for the stop text) would change code that unit tests already fix, and they save few lines. The decision record ADR-PVL-C is written in the document phase. Each of these is an edge case or a style choice, so none blocks the pull request.

Tests: `npm run typecheck` and `npm test` in `cstack/` pass (122 files, 2216 tests).

Independent review: none. The reviewer changed nothing and the tests pass. Judgment calls for the pull request body:
1. A "Yes" answer of a blocking question lets a late declaration through, but cstack cannot tell whether the user or an agent wrote it. ADR-PVL-C states this limit.
2. `publish.md` has no part for exit code 3, which `cstack publish` now returns when the settings have no per-case report. Only the plan guide warns about it.
3. The README lists the reasons for exit code 1, but not a held commit lock or a git failure while the old files are put back.
4. `cstack audit` now says "publish.json holds no result of the check" for finished runs of older versions.
5. A case name with an at sign can notify a GitHub user, and two cases with the same name in one file can hide a failure as unstable.
6. The lock of the check records unit 0, so a refused unit commit says "unit 0".
7. Run on this branch with the real settings, the check would block 7 cases that changed on purpose (6 in `audit.test.ts`, 1 in `plan-guards.test.ts`). The installed cstack 0.4.1 cannot declare them with a `- Changes test:` line.

## Briefing

### What you should know about what was built

Before it pushes, `cstack publish` now runs the old version of each test that the branch changed or deleted, on the final code. It blocks when a case fails and the approved plan does not declare it. This covers what the ticket asked: both groups of versions, the second run for unstable cases, the section in the pull request, the lines in `cstack audit`, and the refusal with exit code 3 when there is no per-case report. I ran `npm run typecheck` and `npm test` again: both pass, with 2257 tests.

**What you need to do.**

- Nothing protects your runs yet. The check only works once you release a new version of `cstack` and install it yourself. This branch is published with 0.4.1, so without the check.
- When a run asks you whether an old test may change, start your answer with "Yes" only when you agree. `cstack` reads that word, but it cannot tell who wrote it. Any other answer keeps the push blocked.

**What to watch.**

- Many runs will stop at the publish step to ask you that question. This branch would block 7 cases that it changed on purpose, because 0.4.1 could not declare them. If plans forget the `- Changes test:` line, you may start answering "Yes" by reflex, and then the check protects nothing.
- The retrospective runs `cstack audit` before the publish step, so the lines of the check never reach a retrospective. To see that the check ran, run `cstack audit` again after the push, or read `publish.json`.
- A snapshot or a fixture that was updated to make a test pass escapes the check. Its old version is put back, but the test that reads it runs only when the test file itself changed.

**What changed since the plan.**

- Six existing cases of `audit.test.ts` were loosened so that they ignore the new audit lines. The plan only expected the case of `plan-guards.test.ts` to change.

#### Details

**What was built and whether it matches the ticket.** `checkOldTests` in `cstack/src/publish/old-tests.ts` (line 121) is called from `cstack/src/commands/publish.ts` right after the whole-suite block and before `pushBranch`. It lists the two groups with `listOldTests` (line 58), runs each file in one round trip of the unchanged `runTemporaryPatch` (line 156), reruns a file with a failing case once (line 155), and judges the runs in the pure module `cstack/src/publish/old-test-verdict.ts`. The result goes into `publish.json` as `oldTests` (`cstack/src/run-state.ts`), and `cstack/src/audit/old-tests.ts` prints it. Every acceptance item of the ticket has a test in `cstack/test/publish.test.ts`, `cstack/test/old-tests.test.ts`, `cstack/test/old-test-verdict.test.ts` or `cstack/test/audit.test.ts`. I ran `npm run typecheck` and `npm test` in `cstack/` on 2026-12-07 after the rebase: 122 files and 2257 tests pass. `cstack/src/temporary-patch.ts` is not in the diff against `origin/main`, as the user chose before the approval.

**Nothing is protected until a release is installed.** The brief forbids the run to change the version in `cstack/package.json` or to install `cstack`, and the installed version is 0.4.1. So the check runs only after the maintainer releases and installs a version that holds this branch. This branch itself goes through the 0.4.1 publish step, which has no old-test check. The `- Changes test:` line of #142 becomes usable in plans at the same time, because 0.4.1 refuses it.

**The "Yes" answer.** `judgeFailures` lets a late declaration through only when a blocking question holds the words of the case and an answer that matches `/^Yes(?![A-Za-z])/` (`## Decisions`, the line about a covered case). The answer is free text, and only the word "open" counts as open (`cstack/src/plan/read.ts`, line 737), so `cstack` cannot tell whether the user or an agent wrote it. ADR-PVL-C states this limit in its consequences. The user needs to know that the first word matters: "Oui", "ok" or "yes, but…" with a lower-case letter all keep the push blocked. The coordinator trial of the brief accepts a quoted French "oui" as approval at the gate, but that rule does not apply to this answer.

**Many stops at the publish step.** Judgment call 7 of the independent review says that, with the real settings, the check would block 7 cases of this branch that changed on purpose: 6 in `audit.test.ts` and 1 in `plan-guards.test.ts`. Most tickets of this repository change existing tests, often word-for-word guards of the guides. Each undeclared change will reach the late-declaration path and stop the run for the user. Tests that a unit wrote can never be declared at approval, because the approval checks that a declared file exists on the target branch (`cstack/src/phases.ts`, line 83), so every review fix that changes what such a test expects also stops. The ticket's own CTO review warned that a check that stops runs for nothing teaches people to ignore it. What to watch in the first week after the release: how many runs stop at publish, and whether the stops come from forgotten declarations in the plan. If they do, the fix belongs in the plan guide, not in the check.

**The retrospective never shows the check.** The phase `retro` (`cstack/src/phases.ts`, line 129) comes before `publish` (line 130), and `publish` depends on it. The retro guide runs `cstack audit` and pastes its lines (`cstack/guides/resolve-issue/retro.md`, line 15). At that moment `publish.json` does not exist, and `publish` is not over, so `oldTestLines` returns no line (`cstack/src/audit/old-tests.ts`, line 16). The first success measure of the epic says that every published run ran the check "and `cstack audit` shows it" (`docs/projects/protect-the-verification-loop.md`, line 29). The audit does show it when someone runs it after the push, which the acceptance case covers, but no step of the workflow does that. This is non-blocking, because scope item 8 and its acceptance case are met. The comment on #148 already tells the next measure to read `publish.json`.

**Snapshots and fixtures escape the check.** The first group keeps every changed path that `isTestFile` accepts (`cstack/src/publish/old-tests.ts`, line 65), and `isTestFile` accepts `__snapshots__` and `fixtures` folders (`cstack/src/unit-files.ts`, line 6). Each such file runs on its own with the per-file command. Vitest gives a report with no case for a file that is not a test, as the plan checked on a markdown fixture, and a run with no case never blocks. A test file that reads the snapshot or the fixture runs only when it changed too. So `vitest -u`, or an edit of an expected-output fixture, can weaken a test without the check seeing it. ADR-PVL-C does not name this limit. A cheap follow-up would run the owning test file of a changed `__snapshots__/<name>.snap`, whose name the convention of vitest and jest fixes.

**Other test runners.** In a repository whose runner writes no report at all for a file that is not a test, such as some setups of jest with a JUnit reporter, a changed helper or fixture under a test folder gives "it wrote no report that cstack can read" and exit code 5 (`cstack/src/publish/old-tests.ts`, line 183). The before-plan block named this risk and did not raise it, because the settings template uses vitest-style reports. It stays a limit for the first repository that uses another runner.

**Loosened audit cases.** The audit now prints `publish: old tests: publish.json holds no result of the check` for every finished run with no `oldTests` (`cstack/src/audit/old-tests.ts`, line 16). Six existing cases of `cstack/test/audit.test.ts` (lines 499, 751, 806, 1348, 1469 and 1699) now filter out lines that start with `publish: old test`, so their checks on the format of every line no longer see these lines. The change is on purpose and narrow, and the new cases at line 1725 check the lines themselves. The plan's approval digest named only the change of `plan-guards.test.ts`.

**Which earlier questions were resolved, and how.** Blocking question 1 is built: a late declaration counts only with a blocking question that holds the words of the case and an answer that starts with "Yes" (units 2 and 6). Blocking question 2 is built: exit code 3 when an old test needs checking and the settings declare no per-case report (unit 4), with the warning in the "Settings" bullet of `plan.md` (unit 9). Blocking question 3 is built: a unit version runs only when a non-merge commit of the branch changed the file afterwards (`cstack/src/publish/old-tests.ts`, line 81), with its own test case in unit 1. Items 3 to 10 of the before-plan block are built as the user accepted them: exit code 5 with the marker kept, the sentence about the marker in `publish.md` (line 53), the section only in a new pull request, no split, the guide path for an undeclared change on purpose (`publish.md`, line 47), one patch per pass, the widened "Existing tests" bullet, and the test of a deleted unit test. The two points added after the plan was drafted are built too: the round trip of #141 is unchanged, and the comparison of the two ways lives in ADR-PVL-C. The odd "unit 0" in a refused unit commit was accepted as it is.

**New questions, both non-blocking, for the user.** I would not add them to the pull request body myself.

1. "The retrospective runs `cstack audit` before `cstack publish`, so the lines of the old-test check never reach a retrospective, while the first success measure of the epic says that `cstack audit` shows the check. Should a follow-up ticket fix this, for example by printing the result of the check in the published report, or by running `cstack audit` once more after the publish step?" For: the user.
2. "A branch that updates a snapshot or an expected-output fixture, without changing the test file that reads it, escapes the old-test check, because only changed files run and a snapshot file gives no case. Should a follow-up ticket also run the test file that owns a changed `__snapshots__/<name>.snap`, and should ADR-PVL-C name this limit?" For: the user.

The other gaps that the reviews found, such as the missing part for exit code 3 in `publish.md`, the at sign in case names and two cases with the same name, are already in the judgment calls of the independent review. One small addition to the exit-code-3 point: the sentence on exit code 5 in `publish.md` (line 53) still says only "a push or a forge call failed", although exit code 5 now also means that an old test could not run.

I also checked security (the redacting `io` and the hidden home folder cover the printed texts and `publish.json`, and the audit prints counts, not case names, so a public retrospective holds no case name), the data model (one optional field, which older records still read), scale (one vitest start per file and pass, two for a failing file, with a ten-minute timeout per run), operations and cost (no new service), and reversibility (removing the call in `publish.ts` turns the check off). I found nothing more in them.

## Non-blocking questions

1. The retrospective runs `cstack audit` before the publish step, so the lines of the check of the old tests never reach a retrospective. Should a follow-up ticket fix that? For: the user.
   The user answered yes on 2026-12-07: a follow-up ticket will cover it.
2. A snapshot or a fixture that was changed to make a test pass escapes the check, because the test that reads it runs only when its own file changed. Should the check also run the test file that owns a changed `__snapshots__/<name>.snap`, and should ADR-PVL-C name this limit? For: the user.
   The user answered yes on 2026-12-07: a follow-up ticket will cover it.

## Pull request

Title: feat(cli): run the old tests on the new code before cstack publish pushes

````markdown
This pull request makes `cstack publish` run the old version of each changed test before it pushes. It blocks the push when an old test case fails and the approved plan did not declare it.

## What was built

The check runs in two passes, right before the push and after the branch update. The first pass uses the version of each test file from the target branch, for every test file that the branch changed or deleted. The second pass uses the version from the newest unit commit, for a unit test that a later commit changed. A later commit that is only a merge does not count.

Each pass puts all its old versions back with the shared temporary patch of #141, runs one file at a time with the per-file test command, and takes the patch off. A failing file runs once more. A case that fails and then passes is unstable. It does not block, and the pull request body lists it.

A case that fails twice blocks the push with exit code 1, unless the approved plan declares it. A declaration that was added only after the approval does not count by itself. It counts when a blocking question holds the words of the case and its answer starts with "Yes". Without a per-case report in the settings, the check exits with 3. When a test file is not back after the check, `cstack publish` exits with 5 and keeps the marker.

The result goes into `publish.json`, and `cstack audit` prints it as lines without a verdict. A section about declared and unstable cases is added to the body, but only for a pull request that `cstack publish` creates. The plan and publish guides and the README describe the new behaviour.

## Decisions

The decision record is `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`. It explains the two groups of old tests, why only the approved declarations count, and why the round trip of #141 stays unchanged. The user answered three questions for this ticket: what lets a late declaration through, what happens without a per-case report, and when a unit version runs.

## Files

The new code is in `cstack/src/publish/old-tests.ts`, `cstack/src/publish/old-test-verdict.ts` and `cstack/src/audit/old-tests.ts`. `cstack/src/commands/publish.ts`, `cstack/src/commands/audit.ts`, `cstack/src/run-state.ts`, `cstack/src/manifest.ts` and `cstack/src/plan/commits.ts` change only where they call the check. The guides `plan.md` and `publish.md`, the README and the specification page are updated.

## Tests

`npm run typecheck` and `npm test` pass in `cstack/` (122 files, 2257 tests). Each negative criterion was proven with `cstack unit break`.

## Judgment calls and follow-ups

- The answer "Yes" is free text, so `cstack` cannot tell who wrote it. ADR-PVL-C names this limit.
- The installed `cstack` 0.4.1 refuses a `- Changes test:` line, so this branch could not declare its own changed tests. Run on this branch, the check would block seven cases that changed on purpose.
- Six existing cases of `cstack/test/audit.test.ts` now ignore the new lines of the audit. New cases check those lines. The approved plan expected only one existing case to change, in `plan-guards.test.ts`. The user accepted the six other changes after the build.
- `publish.md` has no part for exit code 3, and the README does not list a held commit lock among the reasons for exit code 1.
- A case name with an at sign in the new section can notify a GitHub user. Two cases with the same name in one file can hide a failure as unstable. Both are left as follow-ups.
- The independent review changed nothing. The plan file is `docs/plans/2026-12-07-144-run-the-old-tests-on-the-new-code-before-the-push.md`.

## Open questions, not needed for this pull request

This pull request can be merged without their answers.

1. The retrospective runs `cstack audit` before the publish step, so the lines of the check never reach a retrospective. Should a follow-up ticket fix that? For: the user.
   The user answered yes: a follow-up ticket will cover it.
2. A snapshot or a fixture that was changed to make a test pass escapes the check, because the test that reads it runs only when its own file changed. Should the check also run the test file that owns a changed `__snapshots__/<name>.snap`, and should ADR-PVL-C name this limit? For: the user.
   The user answered yes: a follow-up ticket will cover it.

Fixes #144
````

## Documentation

- Decision record: `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`, committed on the branch. The `WHY: ADR-PVL-C` comments are in `cstack/src/publish/old-tests.ts` and `cstack/src/audit/old-tests.ts`.
- Specification page: `docs/projects/protect-the-verification-loop.md`, section 9, now links ADR-PVL-C.
- Epic #137: the body line of ADR-PVL-C now says "accepted, 2026-12-07" and links the record (https://github.com/gambitl/claude-code-stack/issues/137).
- Comment on #144: https://github.com/gambitl/claude-code-stack/issues/144
- Comments on #148 (what the check records), #147 (where the call sits in `publish.ts`) and #176 (the marker `<run folder>/publish-pending`): https://github.com/gambitl/claude-code-stack/issues/148, https://github.com/gambitl/claude-code-stack/issues/147, https://github.com/gambitl/claude-code-stack/issues/176

## Executor notes

- The monitor I armed to wait for unit commits matched older `Cstack-Unit` lines of earlier tickets, so it fired at once. I limited it to the new commit range and waited again.
- Several sub-agent notices arrived late or as interim ("waiting on its own background work", unit 6), so I checked `git status` and running processes before the next unit.
- Unit 3 changed the version words in `listOldTests` from unit 1, because unit 1 had left them out of the plan's wording. Its tests did not check those words.
- Units 3, 4, 6, 7 and 8 reported that `cstack unit green` warned that the test file changed since the red run, and each gave the reason in its report.
- Unit 6 wrote source code before a failing run was saved, then restored the files and ran red again.
- Each `cstack unit red` added a note to the plan file, which I committed after each unit.
- `cstack tracker comment` posted each comment without error.

## Hand-off log

- 2026-12-07: moved #144 to "in progress", committed the plan, built units 1 to 11 with fresh implementers in the order of `cstack unit order`, and committed the red notes in the plan file. Build phase finished, with no escalation. Then ran the four reviewers, the independent review, and rebased the branch onto origin/main (39 new commits, no conflict). Typecheck and tests pass after the rebase (122 files, 2257 tests). Then wrote the documentation, the briefing and the pull request draft, and returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

1. **When you accept a declaration added after the approval, what lets the next push through?** `approvedDeclarations()` reads only the first approved commit of the plan, so a late declaration never counts on its own. Without a way out, an honest change of behaviour that the plan forgot blocks the ticket for good. I recommend this: the push goes through when the declaration is in the current plan and an answered question names its file and case, in the exact words of the refusal. I add one condition: the answer must start with "Yes". Otherwise a "no" from you, plus a declaration that the agent forgot to remove, would still let the push through.
2. **What does the check do when the settings have no per-case report?** Without a report, cstack cannot tell which case fails, so neither the declarations nor the second run work. Pushing anyway would break the first success measure in silence. I recommend a refusal with exit code 3, only when an old test needs checking. I also add a warning to the plan guide before the gate, so the refusal never comes as a surprise at the very end.

**I will do this unless you say no.**

3. When the files are not back after the check, `cstack publish` exits with code 5 and keeps the marker. Exit code 6 already means "a check failed".
4. I also update the paragraph on exit codes 4 and 5 in `publish.md`. Today it only says "a push or a forge call failed", so it never says that a marker is left to repair.
5. The section of declared and unstable cases goes only into a pull request that `cstack publish` creates. An existing pull request is never edited, as today.
6. I do not split the ticket. The pull request section and the audit line are small once the result is recorded.
7. When a case fails without any declaration and the change is on purpose, the publish guide says to add the `- Changes test:` line and a question that stops everything until you answer.
8. All the old versions of one pass go back together, so an old test runs with its old helpers. A helper or a fixture that gives no case does not block.
9. I widen the "Existing tests" rule of the plan guide. A pure rename can stop the old test from loading, and then the plan must declare it too. `plan-guards.test.ts` fixes that paragraph word for word, so I change it with the paragraph.
10. I add a test case where a review fix deletes a test file that a unit wrote. This is the clearest weakening, and the acceptance criteria only cover a change.

**I checked it myself.**

- With the per-file command of this repository, vitest exits with 1 and writes an empty report on a helper and on a `.md` fixture. On a test file that cannot load, it writes one failed case named after the file.

**Good to know.**

- A test that a unit wrote does not exist on `main`, so the plan can never declare it at approval. Every review fix that changes what such a test expects will stop and ask you.
- A declaration added between the approval and the first commit of the plan, at the start of the build, counts as approved. The ADR should say so.

#### Details

**The way through after a late declaration (blocking, someone has to be asked: the user).** `approvedDeclarations()` keeps the first commit of the plan file whose `Approved at` holds a time (`cstack/src/plan/approved.ts`, line 22), so a declaration added later never reaches it. The draft recommendation reads the user's answer from `## Blocking questions`. This flow is coherent with what exists. `cstack publish` already refuses while a blocking question is open (`cstack/src/commands/publish.ts`, line 73), so the run stops until the user answers. The answer is free text, and only the word "open" counts as open (`cstack/src/plan/read.ts`, line 737). So cstack cannot tell a "yes" from a "no" unless the answer has a fixed form. If the user says no, the guide tells the run to remove the late declaration. If the run forgets, the answered question plus the declaration would let the push through against the user's answer. That is a mistake, not cheating, so decision 1 of the epic says cstack should stop it. I recommend that cstack accepts the answer only when it starts with "Yes", and that the question offers that word as its first option. The other answer, a stop for good, was rejected because it leaves no path for an honest change that the plan forgot. By default, if nobody decides, the ticket's scope item 6 blocks and the run can never publish after a late declaration.

**The settings without a per-case report (blocking, someone has to be asked: the user).** `usesReport()` is true only with a `file` command and `report: "junit"` (`cstack/src/test-run.ts`, line 39). I agree with the draft: refuse with exit code 3, and only when one of the two groups holds a file. I rejected a fallback that judges each file by its exit code alone, because a declaration of a single case could then never match, and the second run could not tell an unstable case from a failing one. I rejected running the whole suite with the old versions in place, because decision 2 of the epic fixes "only the files concerned". The refusal would come at the end of a run, after the build and the reviews. So I add one sentence to the "Settings" bullet of `cstack/guides/resolve-issue/plan.md`: when the plan changes or deletes an existing test file and the settings declare no per-case report, tell the user before the gate, because `cstack publish` will exit with 3. The neighbouring "Existing tests" bullet is fixed by `plan-guards.test.ts`. The position of the "Settings" bullet is checked too, so the sentence must stay inside that bullet. Run `check-wording.ts` on it before the plan fixes its words.

**Exit code 5 when the files are not back (non-blocking).** I keep the draft. For `publish`, exit code 6 means "A check failed on the pushed commit" (`cstack/src/manifest.ts`, line 231). Exit code 5 matches US-1 AC5 of the specification.

**The publish guide paragraph on exit codes 4 and 5 (non-blocking).** Scope item 11 updates only the paragraph about exit code 1. The paragraph on exit codes 4 and 5 says that exit code 5 means a failed push or forge call (`cstack/guides/resolve-issue/publish.md`, line 49). After this ticket, exit code 5 also means that the files are not back and the marker stays, or that an old test file timed out or wrote no report. The run would submit a failed report without saying that the worktree holds old test versions and a marker. Add one sentence that tells the run to name the marker and the files in the failed report, as the words of the marker already say. The manifest text of exit code 5 (`TOOL_FAILED`, line 40 of `cstack/src/manifest.ts`) is shared by every command, so give `publish` its own text instead of changing the shared constant.

**The pull request section goes only into a new pull request (non-blocking).** I keep the draft. An existing pull request is found and never edited (`cstack/src/commands/publish.ts`, line 243). The result still goes into `publish.json` and the output.

**No split (non-blocking).** I keep the draft. The CTO review of the ticket allows a split but does not ask for one.

**An undeclared failing case that is on purpose (non-blocking).** I keep the draft. The case takes the same path as scope item 6, so the user decides. The new paragraph of `publish.md` must not use the words "question tool" without the phrases that `question-tool.test.ts` asks for.

**All old versions of one pass go back together (non-blocking).** I keep the draft. I checked it again on a markdown fixture, `cstack/test/fixtures/plans/approved.md`, with the per-file command of `.cstack/settings.json`. Vitest printed its include filter, exited with 1 and wrote a report with `tests="0"`. So a fixture behaves like a helper, and assumption 236 ("writes no report that cstack can read" stops with exit 5) does not fire in this repository. Another test runner may write no report at all for a file that is not a test. A plan that wants to cover this can put back helpers and fixtures without running them when their name does not match the test-name pattern of `isTestFile()` (`cstack/src/unit-files.ts`, line 7). I did not raise it in the short version, because the settings template uses vitest-style reports.

**The "Existing tests" rule of the plan guide (non-blocking).** The bullet asks for a declaration "When a unit changes a behaviour that an existing test checks" (`cstack/guides/resolve-issue/plan.md`, line 37). A unit that only renames or moves a module also updates the import of its test. The old version of that test can no longer load, so it gives one failed case named after the file, and the push blocks. Nothing in the bullet tells the plan to declare it, so a refactor ticket would always stop at publish and ask the user. Add one sentence to the bullet: when the old version of a test file can no longer load, for example because the unit renames what it imports, declare the whole file. `cstack/test/guides/plan-guards.test.ts`, line 96, fixes the bullet word for word, so the unit that changes the bullet changes that constant too. By default, refactor tickets reach the late-declaration path, which is slower but safe.

**A review fix that deletes a unit's test file (non-blocking).** Assumption 231 says the second group runs the version from the newest unit commit that touched a file, when it differs from `HEAD`. A file that a review fix deleted differs from `HEAD`, so it must run, and it is created by the patch. So it goes into `watched` and never into `patchFiles` (`cstack/src/temporary-patch.ts`, line 211). Acceptance only tests a change of such a file. A test case for the deletion proves the most direct weakening and the created-file path of the round trip.

**Tests that a unit wrote can never be declared at approval (good to know).** The approval checks that each declared file exists on the target branch (`cstack/src/plan/approval.ts`, line 22). So for the second group, the only way through is the late-declaration path of the first question. Every review fix that changes what a unit's test expects, even a correct one, stops for the user. That is the purpose of the check, but the user should expect these stops.

**The window between approval and the first commit (good to know).** `cstack next --done plan` writes `Approved at` in the working copy. The plan file is committed only at the start of the build (`cstack/guides/resolve-issue/build.md`, line 28). A declaration written in between counts as approved. The comment of #142 on this ticket already named this limit. ADR-PVL-C should state it, with decision 1 of the epic as the reason not to close it here.

**The lock number 0 (non-blocking, not raised in the short version).** The refusal of the lock prints "unit ${holder.unit}" (`cstack/src/commit-lock.ts`, line 121). A command that waits on the lock during the check would print "unit 0". Nothing else takes this lock while `cstack publish` runs, so the plan can accept the odd message, or print `cstack publish` when the number is 0.

**Signals (not raised in the short version).** The round trip puts the files back on SIGINT and SIGTERM during the test run (`cstack/src/temporary-patch.ts`, line 249). A SIGKILL leaves the marker and the old versions in place. The next `cstack` command then refuses, as #141 designed. Between two round trips no handler is set, but the window is a few `git` calls long.

I also checked security and data leaks (the case names and reasons are already in the public plan, and the `private_names.py` check reads `git log -p`, which holds the plan), the data model (one optional field in `publish.json`), scale (one round trip per file and pass, within decision 2 of the epic), operations and cost (no new service or bill), and reversibility (no destructive step, and the exit codes are documented in the manifest). I found nothing more in them.

Added after the plan was drafted

**I need your answer before the plan is approved.**

1. **Keep the round trip of #141 exactly as it is, with one full round trip for each test run.** A round trip puts back the old versions, runs one file and takes them off again. The other option changes the shared module so that one round trip makes several runs. It touches the file that #176 changes at the same time, and it saves only a few git calls, because both options pay for the start of the test runner. With one round trip per run, the old versions are off the disk between two runs, so a stop at that moment leaves nothing to repair. The other option would leave the patch on disk there. The weak point is that the lock is free between two runs, and the plan closes it by checking that `HEAD` did not move. I recommend keeping the round trip as it is.
2. **Run the version of a unit only when a commit of the branch itself changed the file afterwards, and never because of a merge of the target branch.** Today the plan runs the version of the newest unit commit whenever it differs from `HEAD`. In a repository whose settings say `"integration": "merge"`, the update merges `main` into the branch. When another ticket changed the same test file on `main`, the version of the unit lacks that change, so the check would block a test that nobody weakened. This repository rebases by default, so it would not happen here. But several tickets of this epic change `publish.test.ts` at the same time, so it would happen often in a repository that merges. This narrows scope item 1 of the ticket a little, which is why I ask. I recommend the narrower rule.

**I will do this unless you say no.**

3. The comparison of the two ways to run the tests goes into ADR-PVL-C, which the documentation step already writes, and not into a separate decision record. It says when the other option becomes the better one: when a run often checks more than about ten old test files, or when a commit during the check becomes a real risk.

#### Details

**One round trip per test run (blocking, someone has to be asked: the user, at the approval gate).** I agree with the recommendation under "Architecture options". `runTemporaryPatch` takes the patch off in a `finally` block right after its single test run (`cstack/src/temporary-patch.ts`, line 269), so between two round trips no old version is on disk. A SIGINT or SIGTERM there needs no handler, and a SIGKILL there leaves no marker and nothing to repair. The callback design keeps the patch on across runs, with no signal handler between them, so a stop in that gap leaves the patch and its marker on disk and the next command refuses. That is the opposite of what the blueprint of option 2 claims as its main gain, a safer single apply. The extra cost of option 1 is one `git apply --check`, one apply, one reverse apply, one marker write with copies, and file hashes for each run. That is milliseconds next to the start of vitest, which both options pay once per run because the per-file command takes one file. The refusal of `refuseForMarkers` inside each round trip (line 231) also re-checks the markers before each run, which is cheap and keeps the guarantee of #141 for every run. #176 changes the removal of markers in the same module, so leaving it untouched avoids a conflict with a ticket that runs at the same time. The lock is released between round trips. The only process that could commit in that window is another agent in the same worktree, which the run does not start, and the guard on `HEAD` in unit 4 turns that into a refusal with exit code 1. I rejected option 2 for these reasons. By default, if nobody decides, the plan builds option 1.

**Differences that come only from a merge of the target branch (blocking, someone has to be asked: the user, because it narrows scope item 1).** The decision on the second group says that a unit version runs "when that version differs from `HEAD`" (`## Decisions`, the line about the second group), and unit 1 builds the patch with `git diff-tree HEAD <commit>`. The default integration is rebase (`cstack/src/settings.ts`, line 57). With rebase, the unit commits are replayed on top of the target branch, so a unit version already holds the changes of the target branch, and nothing goes wrong. With `"integration": "merge"`, the update merges the target branch into the branch (`cstack/src/publish/branch.ts`, line 60), and the update-branch phase does the same (`cstack/guides/resolve-issue/update-branch.md`, line 14). After such a merge, a test file that a unit wrote or changed, and that the target branch also changed, differs from `HEAD` only because of the merge. Its unit version lacks the change of the target branch, so its cases about that change fail and the push blocks as a weakened test. The only way through would be a late declaration and a "Yes" from the user, for a test that nobody weakened. The coordinator may also ask for a branch update after another pull request merges, and every call of `cstack publish` runs the check again. The recommended rule: a unit version runs only when `git rev-list --no-merges HEAD ^<unit commit> ^<target ref> -- <file>` is not empty, that is, when a non-merge commit of the branch itself changed the file after that unit commit. The `^<target ref>` part matters, because the commits of the target branch that a merge brought in are reachable from `HEAD` but not from the unit commit. A residual case stays. When a review fix also changed the file after a merge, the unit version still lacks the change of the target branch and may fail. That case blocks and asks the user, which is safe, and ADR-PVL-C should name it. I rejected rebuilding the unit version by reversing only the diffs of the review fixes, because the reverse diffs may not apply and the code would be much larger for a setting that is not the default. Unit 1 gets one more test case: a branch with the merge integration, where the target branch changed a test that unit 1 wrote, gives no file in the second group. By default, if nobody decides, the plan keeps the rule "differs from `HEAD`", and repositories that merge get false refusals.

**Where the comparison of the two options is recorded (non-blocking).** The documentation duty of ADR-PVL-C already says that it explains "why the round trip of #141 stays unchanged", at `docs/decisions/ADR-PVL-C-which-old-tests-the-publish-step-runs.md`. A separate record with the status "proposed" would split one decision across two records, and it would be a file outside the plan that the build must then commit, while the audit expects the decision records of the duties to be committed in the document phase. So the comparison goes into the "Options" part of ADR-PVL-C, with both options, the reasons above and the threshold of about ten files or a real risk of a commit during the check. The record links "Architecture options" of this plan.

I also checked, for what the plan added, security (the redacting `io` and the home folder hidden in case names), the data model (one optional field), operations and cost (one vitest start per file and pass, as before), reversibility and hidden coupling (no module under `cstack/src/publish/` imports from `cstack/src/commands/`, and a late declaration of a test that a unit wrote is read without a check of the target branch, because that check runs only when the plan phase closes, `cstack/src/phases.ts`, line 83). I found nothing more in them.

### Open questions and answers

The round was drafted on 2026-12-07. It was sent to the user through the coordinator on 2026-12-07, as the trial of the brief asks, with each item of the advisor's block as its own question. Orca then answered with an automatic status, not with the user's words: the coordinator had stopped without answering, and the worker should decide itself. The run did not decide, because the brief forbids it to answer the user's questions. It told the coordinator that it waits for the user's answers, and showed the same questions in its own chat, on 2026-12-07.

The coordinator then sent the user's answers on 2026-12-07. The user chose each answer in the question tool of the coordinator's session, and the coordinator quoted each choice word for word. The user picked the recommended option for all eleven questions and wrote no free answer: blocking question 1 « Ta réponse « Yes » dans les questions bloquantes (recommandé) », blocking question 2 « Refuser avec le code 3 et prévenir avant la validation du plan (recommandé) », and « Oui (recommandé) » for items 3 to 10 of the advisor's block and for the list of negative criteria. Each answer is written as a rule in `## Decisions`.

1. Blocking question 1, asked by the brief of the run and first raised in pull request #171. Recommended answer: read the answer from `## Blocking questions`. A declaration that is in the current plan but not in the approved plan counts only when an answered blocking question names its file and its case, in the exact words that the refusal of `cstack publish` prints. Adding the declaration alone never unblocks the push, so the negative criterion holds. When the user answers no, the run removes the late declaration and changes the code or the test until the old test passes. An agent that writes a false answer is out of reach, as decision 1 of the epic says for the hook: the checks stop mistakes, not an agent that cheats on purpose. The other answer, a stop for good, leaves no way on for an honest change of behaviour that the plan forgot.
2. Blocking question 2. Recommended answer: refuse with exit code 3, but only when at least one old test needs checking. When nothing changed in any old test, the push goes on whatever the settings say. The first success measure says that every published run ran the check, and a push without it would break that in silence. This repository and the settings template of the skill both declare the per-case report.
3. Non-blocking, with a recommendation the user may refuse: when the files are not back after the check, `cstack publish` stops with exit code 5 and keeps the marker. Exit code 6 already means a failed check for `publish`. Exit code 5 matches US-1 AC5 of the specification, and the publish guide already ends the run with a failed report on exit code 5.
4. Non-blocking, with a recommendation the user may refuse: the section of the declared and unstable cases goes only into a pull request that `cstack publish` creates. A later call of `cstack publish` finds the pull request and never edits its body, as today. It still prints the result and records it in `publish.json`.
5. Non-blocking, with a recommendation the user may refuse: no split. The ticket is large, but the section of the pull request body and the line of the audit are small once the check records its result, so they stay in this pull request.
6. Non-blocking, with a recommendation the user may refuse: when a failing case is not declared at all, and the change of behaviour is on purpose, the publish guide tells the run to add the `- Changes test:` line to the unit and a blocking question for the user. So an honest change found late takes the same path as scope item 6, and the user decides.
7. Non-blocking, with a recommendation the user may refuse: all the old versions of one pass go back together, so an old test runs with its old helpers. A helper or a fixture under a test folder counts as a test file, and its run gives no case. I checked it on 2026-12-07 with the per-file command of this repository: on `cstack/test/helpers/plan-repo.ts`, vitest exits with 1 and writes a report with no case. On a test file that cannot load, it exits with 1 and writes one failed case named after the file. So a run with no case does not block, and it is recorded as having no case. A test file that cannot load still blocks through its failed case.

The points added after the plan was drafted went to the user through the coordinator on 2026-12-07, as their own stop before the approval gate, because the second one is Blocking question 3. The choice of the architecture and the place of its comparison were asked in the same message. Orca first sent an automatic status that told the worker to decide itself, and the run waited. The coordinator then sent the user's answers on 2026-12-07, each quoted word for word: « Un aller-retour par fichier, fonction de #141 inchangée (recommandé) », « Seulement si un commit de la branche, hors merge, a changé le fichier après l'unité (recommandé) » for Blocking question 3, and « Oui (recommandé) » for the place of the comparison.

The approval gate went to the user through the coordinator on 2026-12-07. `cstack next --done plan` refused only with "Status is not `approved`." before it. Orca first sent an automatic status that told the worker to decide itself, and the run waited. The user then approved the plan, through the coordinator, on 2026-12-07, with the option « Oui, j'approuve le plan (recommandé) ». The dialog showed the digest, including that unit 9 changes an existing case of `cstack/test/guides/plan-guards.test.ts` on purpose, without a `- Changes test:` line.

### Architecture options

Two fresh architects drafted a blueprint on 2026-12-07. One had the brief "the smallest change with maximum reuse", the other "the cleanest structure". Both agree on the listing of the two groups with git, on the patch of a pass that puts back every old version of that pass at once, on the marker `<run folder>/publish-pending` with the lock number 0, on a pure module that judges the runs, on an optional field in `publish.json`, on a small audit module, and on a call site of about ten lines in `publish.ts`. They differ on one point: how several test runs happen while the old versions are in place.

**Option 1, recommended: reuse `runTemporaryPatch` exactly as it is.** Each test run is one round trip. A round trip applies the whole patch of its pass, runs one file with the per-file command, takes the patch off and compares the fingerprints. A rerun of a failing file is one more round trip with the same patch. The shared module of #141 and its tests do not change, which matters because #176 changes the removal of markers in the same file at the same time. The extra cost is a few git calls and file hashes for each run, which is small next to the start of a test runner. The weak points: the lock is released between two round trips, so a commit could land in the middle of the check. A guard that reads `HEAD` before and after the check turns that into a refusal. Each round trip also prints the last lines of its run, so the output is long.

**Option 2: change `runTemporaryPatch` so that one round trip makes several runs.** Its single test run becomes a callback that may call a `run` function as many times as it needs. `cstack unit break` passes a callback that makes one run and prints its output, so its texts stay the same. A pass then holds one lock, one marker, one apply and one removal, and the check covers one `HEAD` for sure. The cost: it changes the module of #141, its tests and its contract, in the file that #176 also changes. It does not save the expensive part, which is the start of the test runner. It also leaves no signal handler between two runs of a pass, so a stop in that gap leaves the patch on disk with its marker.

**Recommendation: option 1.** It reuses the shared round trip without touching it, its extra cost is small, and the guard on `HEAD` closes its main gap. Option 2 becomes the better choice when a run often checks more than about ten old test files, or when a commit during the check is a real risk. The user chooses at the approval gate.

Ideas taken from option 2 into option 1: the lock path comes into the check from `publish.ts`, so no module outside `commands/` imports from `commands/`; the home folder is hidden in the case names that reach the pull request body; a case that fails first and is skipped or missing in the rerun counts as failing; the record of a check that stopped keeps its reason.
