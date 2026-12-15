# Plan: #242 — A0-4: Stop cstack publish from waiting forever on git apply

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-15
Ticket: https://github.com/gambitl/claude-code-stack/issues/242
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/git-apply-time-limit
Target branch: main
Conversation language: French
Status: approved
Approved at: 2026-12-15T16:02:20+01:00
Ready for review at: not yet

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** `cstack publish` once waited 18 minutes for a git command that never finished, and nothing told anyone. It should stop with a clear message instead.

- **What the title means**: `git apply --check` is the git command that tests whether a patch (a list of changes to files) can be applied, without applying it. `cstack publish` runs it before the checks at the push, and today it waits for it with no time limit.
- **Why we are doing it**: on 2026-12-14, the run of #227 lost about 18 minutes because this command never ended. The agent only noticed because it looked at the running processes. A run with no one watching could wait for hours.
- **For the user**: when git hangs, the run stops after a short delay with a message that names the git command, so the agent can try again instead of waiting in silence.

**Goal.** Give the `git apply` calls of the checks at the push a time limit, and turn a hang into a clear failure with exit code 5.

### Where things are today (read first)

* **The call that hung**: `cstack/src/temporary-patch.ts` → `runTemporaryPatch()` (~line 284) runs `spawnSync("git", ["apply", "--check", "--recount", "-"], { cwd: root, encoding: "utf8", input: o.patch })`. It has no `timeout` option. The helper `applyCopy()` (~line 278) applies the copy of the patch and takes it off again with `-R`, also with no time limit.
* **Who calls it**: `cstack/src/publish/new-tests.ts` and `cstack/src/publish/old-tests.ts`, the two checks at the push, both through `runTemporaryPatch()`.
* **What was seen**: cstack 0.6.0 has the same line in `dist/temporary-patch.js`. The child `git apply --check --recount -` started a few seconds after `cstack publish` began. It stayed asleep (process state `S`) for more than 18 minutes and used 0.01 seconds of processor time. The executor stopped it and ran `cstack publish` again, and the second run finished normally.
* **What is not the cause**: a quick test shows that `spawnSync` closes the input of the child after it writes the patch, for an empty input and for a large one. So the simple explanation, "git never sees the end of its input", does not hold. The real cause is still unknown.
* **Exit code 5**: `cstack/src/manifest.ts` already defines code 5 of `cstack publish` as "a tool that cstack ran failed". #236 and #237 use it when git cannot read `HEAD`.

### Scope

1. Try to reproduce the hang, for at most 30 minutes. The time limit of step 2 protects `cstack publish` whatever the cause, so a longer search costs tokens for little gain. The commits of #227 are on `main` through the merge 8a808bf. Write down what you find in the plan, even when you find nothing.
2. Give a time limit to the three `git apply` calls of `runTemporaryPatch()`. These calls are the check, the apply and the reverse apply.
3. When the check or the apply runs out of time, stop the child, put the files back as they were, and exit with code 5. The message names the git command and the time limit.
4. When the reverse apply runs out of time, keep the marker on disk and exit with code 5. The marker is the folder where cstack keeps a copy of the files while a patch is applied. With it, `cstack marker fix` can put the files back later.
5. Say in `cstack/guides/resolve-issue/publish.md`, section "Exit codes 4 and 5", what to do after this stop: run `cstack publish` once more, and submit a failed report when it stops again.

### Acceptance (TDD)

* `cstack/test/publish.test.ts` or the test file of the temporary patch: a fake `git` that sleeps on `apply --check` makes `cstack publish` end with code 5 within the time limit, and the message names `git apply --check`. Write this case first and watch it fail.
* The same file: after that stop, the files of the branch are exactly as they were before the check.
* The same file: a fake `git` that sleeps on `apply -R` leaves the marker on disk and ends with code 5.
* `npm test` and `npm run typecheck` are green in `cstack/`.

**Size: S** · Blocked by: none · Feeds: #262.

### Decisions already taken upstream

The parent project is epic #245, "Agents run the ticket" (https://github.com/gambitl/claude-code-stack/issues/245). Its specification is `docs/projects/agents-run-the-ticket.md`. This is the decisions block of the epic, copied as it is.

**Decisions taken on 2026-12-15.**

1. The page becomes the plan. A run no longer writes a file in `docs/plans/`, and the plans already there stay.
2. The run stops for the maintainer only for an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. It also stops for a blocked ticket. Section 11 of the specification defines each topic.
3. A shared structure is something that other tickets build on, such as a shared component, a boundary between modules, a public interface or a data schema. The run stops when a choice creates or changes one.
4. A strong security decision is about who may do what, secrets, one client's data seen by another, outside input that is run or stored, or a new outside dependency.
5. The CTO advisor decides the stops before the code. When it fails, the run stops and asks the maintainer.
6. `cstack` imposes five protections and nothing else. They are the CTO advisor before the code, the proof of the tests at the push, a review by an agent that did not write the code, the public text rules, and the check of the sourced facts.
7. A run goes through four phases guided by `cstack`. One builder organises the build, and one independent review is required.
8. Each ticket removes the plan code that it replaces. The way back is to install 0.7.0 again.
9. `main` may be half moved to the page between two merges of A2. No version is released before A3.
10. Before runs 9 and 10, the coordinator writes the list of the decisions of the comparison ticket that touch the four topics. The missed stops are counted against that list.
11. Benchmarks move to step 9 of the roadmap.
12. The maintainer decides after reading the results, with no rule written before. The agent recommended writing one rule before the runs.

**Decisions taken while cutting the tickets on 2026-12-15.**

1. A0 removes `cstack audit`, the end-to-end test of a whole run, and `cstack plan status` and `cstack plan section`, before anything is built.
2. No command reads both the plan and the page. Each ticket of A2 removes at once the plan code that it replaces.
3. Each visual of the page is a separate file. A chart or a diagram is an SVG file, and a sketch of a front-end page is a small HTML file. `cstack` builds the HTML file with its own small converter and no new runtime dependency. The browser blocks every script through images, sandboxed frames and a Content Security Policy.
4. A run takes the name of its ticket key, and the option `--plan` becomes `--run`.
5. The builder records a "no new behaviour" line in the run state, and the independent reviewer checks its reason.
6. ADR-ART-C and ADR-ART-D are written in A1 instead of A2.

**Open questions.** Section 9 of the specification lists them with a default each: where the page lives, the model of the builder, the size of the page, runs in progress during the upgrade, and front-end work without a design.

**ADRs to create.**

- ADR-ART-A, "The page replaces the plan file", in A1 (#253). It replaces ADR-PTP-B.
- ADR-ART-B, "What the run state holds", in A1 (#252). It amends ADR-SIC-B.
- ADR-ART-C, "When a run stops for the maintainer", in A1 (#251).
- ADR-ART-D, "The shape of a run", in A1 (#251).
- ADR-ART-E, "Results of step 3", in A3 (#266).

The epic names these existing ADRs:

- [ADR-MFR-A: Results of the baseline measure](../decisions/ADR-MFR-A-results-of-the-baseline-measure.md)
- [ADR-PTP-B: Plan format version 4](../decisions/ADR-PTP-B-plan-format-version-4.md)
- [ADR-SIC-B: Where the run state lives and how its formats are versioned](../decisions/ADR-SIC-B-run-state.md)

The epic places this ticket in milestone A0, "Clear the ground". It says this about it: "It also holds #242 and #243, two fixes of `cstack publish` that came from epic #221. They can run at the same time as that chain, and they must merge before #262 and #259, which change the same places."

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

none

## Dependencies

clear

## Code mapping

**Entry point.** `runTemporaryPatch()` in `cstack/src/temporary-patch.ts` (lines 275 to 334) makes the three `git apply` calls. The check, at line 284, sends the patch through standard input with `spawnSync(..., { input: o.patch })`. The marker is written after the check (line 288). The apply and the reverse apply go through `applyCopy()` (line 278), which gives git the copy `break.patch` of the marker as a file path. The reverse apply runs in a `finally` block after the tests (line 319). The signal handler `onSignal` (line 299) also calls `applyCopy("-R")`. No call has a `timeout` option.

**Results and exit codes.** `TemporaryPatchResult` (lines 236 to 241) has five kinds: `stopped`, `locked`, `does not apply`, `not back` and `back`. The two callers map them to exit codes in the same way. `cstack/src/publish/new-tests.ts` does it at lines 219 to 224, and `cstack/src/publish/old-tests.ts` at lines 205 to 210. `does not apply` gives code 1, and `not back` gives code 5 with the marker kept. When the reverse apply fails, the code prints `git apply -R says: ...`, writes the fingerprints "as left" with `writeLeft()`, keeps the marker and returns `not back` (lines 323 to 327). So a reverse apply that is stopped by a time limit already reaches code 5 with the marker on disk. Only its message does not say that the command ran out of time.

**How a test sets the time limit and the fake git.** `PublishDeps` in `cstack/src/commands/publish.ts` (lines 50 to 56) already carries one value that only tests change, `lockWaitMs`. `publish()` builds `checkOptions` at line 291 and gives them to `checkNewTests()` and `checkOldTests()`. The checks and `runTemporaryPatch()` start git with `process.env`, not with `deps.env`. So a publish test that puts a fake `git` in front of these calls must change `process.env.PATH`, with `vi.stubEnv()` and then `vi.unstubAllEnvs()`, as `cstack/test/publish.test.ts` does at lines 208 to 216. The fake git of the existing publish tests is a shell script that runs the real git for every other command (lines 2268 to 2273 and 2334 to 2337). `cstack/test/publish.test.ts` sets a test timeout of 30 seconds (line 18). `cstack/test/temporary-patch.test.ts` has a block "the temporary patch" (from line 254) with a git repository and an `options()` helper (line 265) that calls `runTemporaryPatch()` directly.

**Precedent for a time limit.** `createRunner()` in `cstack/src/orca/run.ts` (line 30) uses `timeout` with `killSignal: "SIGKILL"`. When `spawnSync` reaches its `timeout`, it kills the child, closes the pipes, and returns `status: null`, the signal, and an error with the code `ETIMEDOUT`.

**Exit code 5.** The manifest entry of `cstack publish` (`cstack/src/manifest.ts`, line 175) already names "a git command of a check" among the causes of code 5. So the manifest does not change.

**The guide.** `cstack/guides/resolve-issue/publish.md` has the section "Exit codes 4 and 5" from line 49. Its last paragraphs already follow the pattern "Run `cstack publish --plan <plan file>` once more. When it fails again, submit a failed report".

**The marker fix.** `cstack marker fix` (`cstack/src/commands/marker-fix.ts`) first tries `git apply -R --check` and `git apply -R` on the copy of the patch. When that fails, it copies a file back only when the file is exactly as cstack left it, which needs the `left` fingerprints of `writeLeft()`. ADR-PVL-B rejected a plain copy of every file from the marker, because it can erase work done after the patch. The marker fix calls git with no time limit, and this ticket does not change it.

**Risks.** `cstack/src/temporary-patch.ts` is a busy file: it changed in 15 of its last 30 commits, almost always with `cstack/test/temporary-patch.test.ts`. #243 also changes `cstack/test/publish.test.ts` and maybe the section "Exit codes 4 and 5" of the publish guide. #249 changes the top of every guide and `cstack/src/manifest.ts`. The other users of `temporary-patch.ts` (`marker-fix.ts`, `next.ts`, `publish.ts`, `report-submit.ts`, `measure.ts`, `audit.ts`, `plan-status.ts`, `plan-section.ts`) use only the marker helpers, not `runTemporaryPatch()`.

**Governing decisions.** ADR-PTP-A says what proves a ticket at the push. ADR-PVL-B says how `cstack marker fix` puts files back. ADR-PVL-C says which old tests run. The `WHY:` comment at line 243 of `temporary-patch.ts` says that only a marker on disk keeps the patch visible after cstack is killed.

**The try to reproduce the hang (step 1 of the scope).** It took about 7 minutes, on 2026-12-15, in a temporary clone under the scratch folder of the session, with no remote call. The clone was at `8a808bf^2`, the last commit of #227, with `main` at `8a808bf^1`. The patch came from `listNewTests()` of the installed cstack 0.7.0. It holds 104,346 bytes for 21 code files. The machine had Node 26.10.0, git 2.55.0 from Homebrew, and macOS.

- One process ran the exact call of line 284, with the patch on standard input, 300 times. None hung, and the slowest call took 12 ms.
- Eight processes ran it 1,000 times each, at the same time. 10 of the 8,000 calls hung until a time limit of 20 seconds killed them. A second round with a limit of 60 seconds gave 14 hangs out of 8,000. The calls that did not hang took at most 44 ms.
- The macOS tool `sample` showed where a hung git waited: `cmd_apply`, `apply_patch`, `strbuf_read`, `read`. So git waited for the rest of its standard input, which never came. It had used 0.01 seconds of processor time, as in the run of #227.
- The same patch given to git as a file path, with eight processes of 1,000 calls each, never hung. The slowest call took 32 ms.
- A small patch of 1,165 bytes on standard input, with eight processes of 1,000 calls each, never hung either.

So the cause is the way the patch reaches git, not git itself. Under load, and with an input larger than the buffer of the pipe, Node sometimes neither finishes writing the input nor closes it. git then waits forever. The apply and the reverse apply already read the patch from a file, so they did not show this problem.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The check gives git the patch through its standard input, with no time limit. Source: `cstack/src/temporary-patch.ts`, line 284: "const checked = spawnSync("git", ["apply", "--check", "--recount", "-"], { cwd: root, encoding: "utf8", input: o.patch });"
- The apply and the reverse apply give git the copy of the patch in the marker as a file path, with no time limit. Source: `cstack/src/temporary-patch.ts`, line 278: "const applyCopy = (...args: string[]) => spawnSync("git", ["apply", ...args, "--recount", copy], { cwd: root, encoding: "utf8" });"
- The marker, with the copy of every watched file and of the patch, is written after the check and before the apply. Source: `cstack/src/temporary-patch.ts`, line 288: "writeMarker(marker, root, [...new Set([...o.patchFiles, ...o.watched.filter((file) => fingerprints[file] !== null)])], fingerprints, o.info, o.patch);"
- The reverse apply runs after the tests, in a `finally` block, through the same helper. Source: `cstack/src/temporary-patch.ts`, line 319: "removed = applyCopy("-R");"
- When the reverse apply fails or a watched file differs, the temporary patch keeps the marker and returns the files that are not back. Source: `cstack/src/temporary-patch.ts`, line 327: "return { kind: "not back", files: left, run };"
- The check of the new tests turns files that are not back into exit code 5. Source: `cstack/src/publish/new-tests.ts`, line 224: "if (result.kind === "not back") return stopHere("the files are not back", 5, "");"
- The check of the old tests turns files that are not back into exit code 5. Source: `cstack/src/publish/old-tests.ts`, line 210: "if (result.kind === "not back") return stopHere("the test files are not back", 5, "");"
- Exit code 5 of `cstack publish` already covers a git command of a check, so the manifest needs no change. Source: `cstack/src/manifest.ts`, line 175: "5: "A tool that cstack ran failed. It can be a push, a forge call, a git command that reads `HEAD` or updates the branch, a git command of a check, or a git command after the integration and end-to-end tests. It can also be a test file that could not run in a check, or test files that are not back after a check. When the files are not back after a check, the marker stays, and you put the files back with `cstack marker fix` before anything else. After a push, it can also be a section of the checks in the pull request that could not be updated, or a waiting comment that could not be posted.","
- The dependencies of `publish()` already carry a value that only tests change. Source: `cstack/src/commands/publish.ts`, line 56: "lockWaitMs?: number;"
- `cstack marker fix` copies a file back from the marker only when the file is exactly as cstack left it. Source: `cstack/src/commands/marker-fix.ts`, line 63: "if (prints === undefined || left === undefined || left[file] !== now[file]) return true;"
- `cstack marker fix` puts a file back by copying it from the marker. Source: `cstack/src/commands/marker-fix.ts`, line 71: "copyFileSync(join(copies, file), join(root, file));"
- The runner of the Orca and tracker code already stops a program at its time limit with `SIGKILL`. Source: `cstack/src/orca/run.ts`, line 31: "killSignal: "SIGKILL","
- A case of the publish tests may take up to 30 seconds. Source: `cstack/test/publish.test.ts`, line 18: "vi.setConfig({ testTimeout: 30_000 });"
- The result for files that are not back carries a test run today. Source: `cstack/src/temporary-patch.ts`, line 240: "| { kind: "not back"; files: string[]; run: TestRun }"
- The fingerprints of the watched files are taken right before the marker is written. Source: `cstack/src/temporary-patch.ts`, line 286: "const fingerprints = unitFileHashes(root, o.watched);"
- The first paragraph of the section "Exit codes 4 and 5" of the publish guide ends with the advice for test files that are not back. Source: `cstack/guides/resolve-issue/publish.md`, line 51: "Exit code `4` means that the forge client is missing. Exit code `5` means that a tool that `cstack publish` ran failed. It can be a push, a forge call, a git command that reads `HEAD` or updates the branch, a git command of a check, or a git command after the integration and end-to-end tests. It can also be a test file that could not run in a check, or test files that are not back after a check. After a push, it can also be a section of the checks in the pull request that could not be updated, or a waiting comment that could not be posted. Submit a failed report that names the problem with `cstack report submit failed --plan <plan file>`. When the reason says that test files are not back, name the marker folder and those files in the failed report."
- `cstack marker fix` already has a function that puts back the files that differ, when each one is as cstack left it. Source: `cstack/src/commands/marker-fix.ts`, line 55: "/** Puts back the files that differ, when each is as cstack left it. Returns the files that cannot be put back. */"
- `cstack marker fix` already imports helpers from the temporary patch file, so a function moved there creates no import cycle. Source: `cstack/src/commands/marker-fix.ts`, line 9: "import { differingFiles, fileList, filesUnder, markerState, markersOfRun, real, type MarkerState } from "../temporary-patch.js";"

## Decisions

- On 2026-12-15, the user moved this ticket into milestone A0 of epic #245. Do not ask about it again. (2026-12-15, from the brief of the run)
- Try to reproduce the hang for at most 30 minutes, and do not ask about this limit again. The time limit protects `cstack publish` whatever the cause, so a longer search costs tokens for little gain. Try it only in a temporary repository or in the tests, never against the real remote of this repository. (2026-12-15, from the brief of the run)
- The run chooses the value of the time limit. The plan writes the value and its reason. (2026-12-15, from the brief of the run)
- The tests must be able to set a short time limit, so that the full suite never waits for the real one. Keep the new cases fast. (2026-12-15, from the brief of the run)
- This ticket adds new failing cases, so `## Implementation units` holds no `No new behaviour:` line. The cases where a fake `git` sleeps on `apply --check` or on `apply -R` fail on the old code, and `cstack publish` proves the ticket with them at the push. (2026-12-15, from the brief of the run)
- `cstack publish` runs the old version of each changed or deleted test file on the new code. A failure there is information for the pull request, and it never blocks the push. The pull request writes what `cstack publish` really printed, never a forecast, and explains each failure in one sentence. (2026-12-15, from the brief of the run)
- The user leads like a CTO, without micromanagement. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. A ticket that reaches its pull request with no question is the normal case. This ticket adds a time limit to three git calls, so none of these topics should come up unless the run finds something that the ticket did not foresee. (2026-12-15, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-15, from the brief of the run)
- Four tickets of epic #245 run at the same time, each in its own worktree. #249 removes `cstack audit`. This ticket gives a time limit to `git apply` in `cstack publish`. #243 tells a real "no" from a git failure in the merge-base checks of `cstack publish`. #251 writes the decision records ADR-ART-C and ADR-ART-D. #250 starts after #249. (2026-12-15, from the brief of the run)
- #243 also changes `cstack/test/publish.test.ts`, and it may change the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md`. Add the new cases as a new block of tests, or in the test file of the temporary patch. Do not reorder the cases that exist. Keep each change in a shared file small, so that the second branch to merge updates without trouble. (2026-12-15, from the brief of the run)
- #249 removes the block of mandatory steps at the top of every guide, `publish.md` included. In `cstack/guides/resolve-issue/publish.md`, change only the section "Exit codes 4 and 5". (2026-12-15, from the brief of the run)
- #249 changes `cstack/src/manifest.ts`. Change it only if code 5 of `cstack publish` does not already cover a git command that runs out of time. (2026-12-15, from the brief of the run)
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. (2026-12-15, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-15, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-15, from the brief of the run)
- The run uses the installed `cstack` 0.7.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. The plan file is in format `cstack-plan/4`, and a unit declares no files and no tests. An implementer writes its code and its tests in the order it likes, runs the tests of its unit, and commits with plain git. Its commit carries the trailer `Cstack-Unit: <n>`. (2026-12-15, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-15, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-15, from the brief of the run)
- The retrospective lists each refusal or question of the hook and each refusal of `cstack publish`, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` 0.7.0 did. (2026-12-15, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-15, from the brief of the run)
- Never change `.cstack/settings.json` in this branch. (2026-12-15, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says, and never answer a question yourself. Questions after the build that can wait are not a stop. Keep the context of each stop to about one screen, and start with what needs the user's judgment. (2026-12-15, from the brief of the run)
- When the run needs to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of the preamble of Orca. (2026-12-15, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-15, from the brief of the run)
- An automatic message of Orca that says the coordinator stopped without answering is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-15, from the brief of the run)
- Never merge the pull request, because the user merges it. Never push a tag that starts with `v`. (2026-12-15, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`, and never read the session folders of the comparison runs. A helper that may read session files, such as the CTO advisor or a reviewer, is told in its prompt that it may read only the session files of this run. (2026-12-15, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-15, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-15, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-15, from the brief of the run)
- This branch changes the source of the `cstack` that the user and the other runs use. Never run `npm install -g`, `npm link` or `cstack skills install`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-15, from the brief of the run)
- The repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives, or a path from this machine. This covers files, commits, the pull request, ticket comments, the plan file and the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-15, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, and `python3 -B scripts/private_names.py check <that file>` exits with 0. Never print the private list. (2026-12-15, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. (2026-12-15, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-15, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-15, from the brief of the run)
- Never use `git commit -a` for a fix. Run one action per shell call when an action changes files or commits. (2026-12-15, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-15, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-15, from the brief of the run)
- `cstack tracker move` once exited with 1 although it printed "Moved" and the label was set. If it happens again, check the label on GitHub and go on. Keep the full standard error output of the command, and copy it into the retrospective with the tag `[cli]`. (2026-12-15, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. (2026-12-15, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-15, from the brief of the run)
- Never name the folder of the run records, `<git dir>/cstack`, in a shell command, not even to read it or to wait on it. The hook refuses such a command. Use the `cstack` commands that the guides give. (2026-12-15, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-15, from the brief of the run)
- Before a helper reports, it waits until each background task that it started has finished, such as a test run. The same holds for the executor before its report. Say this in the prompt of each helper that runs tests. (2026-12-15, from the brief of the run)
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts`. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-15, from the brief of the run)
- After you resolve a conflict during the update of the branch, run `npm run typecheck` in `cstack/` before the tests. (2026-12-15, from the brief of the run)
- Four runs share this machine, so their test runs often go at the same time. A case can then pass the five-second timeout of vitest with no bug. When one test file fails during a full run, run it alone before you look for a bug. (2026-12-15, from the brief of the run)
- Before the plan fixes a new sentence of a guide, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts` on the new sentence, because the script does not cover them. (2026-12-15, from the conventions file)
- Each of the three `git apply` calls of `runTemporaryPatch()` has a time limit of 60 seconds, held in one named constant of `cstack/src/temporary-patch.ts`. The reason: these calls took between 12 and 44 ms in the try to reproduce, even with eight processes at once. 60 seconds leaves a wide margin for a slow disk, an antivirus scan or a large patch, and a hang then costs one minute instead of hours. (2026-12-15, an assumption not asked)
- `runTemporaryPatch()` takes the time limit as an optional value of its options, and `publish()` takes it as an optional value of its dependencies, next to `lockWaitMs`. `publish()` passes it through the check of the new tests and the check of the old tests. Tests use these values to set a short limit. No environment variable and no command-line option sets it. (2026-12-15, an assumption not asked)
- A `git apply` call that reaches the time limit is stopped with `SIGKILL`, as `createRunner()` of `cstack/src/orca/run.ts` does. `git apply` without `--index` takes no lock file, and `SIGKILL` cannot be ignored, so the call always returns at the limit. (2026-12-15, an assumption not asked)
- When the check runs out of time, no file has changed. `runTemporaryPatch()` returns a result that both checks turn into exit code 5. The message names the git command and the time limit in seconds. It also says that every file is back and that nothing was pushed. (2026-12-15, an assumption not asked)
- When the apply runs out of time, `runTemporaryPatch()` first writes the fingerprints of the watched files as left, with `writeLeft()`. Then it puts the files back with `putBack()`, the function of `cstack marker fix` that copies a file back only when it is exactly as cstack left it. Move `putBack()` and the helpers it needs from `cstack/src/commands/marker-fix.ts` into `cstack/src/temporary-patch.ts`, so that both use the same function and the rule of ADR-PVL-B stays in one place. Its message then takes the prefix and the words of its caller. Do not write a second copy routine. When every file is back, the marker is removed, and the checks exit with code 5 and the same kind of message as for the check. When a file still differs, the marker stays, and the checks exit with code 5 and the words for files that are not back. (2026-12-15, the user, through the coordinator)
- Also remove the cause of the hang. `runTemporaryPatch()` writes the marker before the check, and `git apply --check` reads the copy `break.patch` of the marker as a file path, through the same helper as the apply and the reverse apply. Nothing in `runTemporaryPatch()` sends the patch through standard input any more. When the check refuses the patch or runs out of time, the marker is removed again, as for a failed apply. The time limit stays on the three calls, for any other cause. (2026-12-15, the user, through the coordinator)
- In a fake `git` of the tests, a command that must hang uses `exec sleep`, so that the kill at the time limit stops the `sleep` too and leaves no stray process. (2026-12-15, an assumption not asked, from the advice before the plan)
- When the reverse apply runs out of time, the existing path for files that are not back stays: the marker stays with the fingerprints as left, and the checks exit with code 5. Instead of `git apply -R says: ...`, cstack prints that `git apply -R` did not end within the time limit and that cstack stopped it. (2026-12-15, an assumption not asked)
- The signal handler of `runTemporaryPatch()` uses the same time limit for its reverse apply, because it calls the same helper. (2026-12-15, an assumption not asked)
- `cstack/src/manifest.ts` does not change, because exit code 5 of `cstack publish` already covers a git command of a check. (2026-12-15, an assumption not asked)
- The section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md` gets one paragraph, in the style of its last two paragraphs. When the reason says that a git command did not end within its time limit, the agent runs `cstack publish --plan <plan file>` once more. When it stops again, the agent submits a failed report that names the git command. (2026-12-15, an assumption not asked)
- `cstack marker fix` keeps its git calls without a time limit. The ticket covers only the three calls of `runTemporaryPatch()`. (2026-12-15, an assumption not asked)
- After the run, report to the coordinator with one `worker_done`, whatever the ending. Give the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do. Stay available afterwards, because the coordinator may ask to update the branch after another pull request merges. (2026-12-15, from the brief of the run)
- The user approved the plan with three units on 2026-12-15. (2026-12-15, the user, through the coordinator)
- Ticket #243 (pull request #271) merged into `main` at 1d2488cd. It changes `cstack/src/publish/branch.ts` and adds cases at the end of `cstack/test/publish.test.ts`, so this branch needs an update before the push. When `cstack publish` brings the branch up to date and a conflict shows at the end of `cstack/test/publish.test.ts`, keep the cases of both tickets. After you resolve it, run `npm run typecheck` in `cstack/` before the tests. (2026-12-15, from the coordinator)

## Architecture

The approach is locked by the ticket and the answers of the question round, and the change is small: one helper runs the three `git apply` calls on the copy of the patch with one time limit, and the put-back of `cstack marker fix` is shared. No new decision since the question round.

## Implementation units

<!-- Phase plan writes the units here. Until then this section holds no unit. Every unit has the heading "### Unit <n>: <name>", numbered 1, 2, 3 with no gap. The heading carries no status, because the status comes from git. The lines of a unit come in this order:
- Minimum code: what the unit builds, and what its tests check
- Refactor:
- Commit message: on one line only
- Depends on: unit numbers separated by ", ", or the word none
- Design specification: optional, for user-interface units only
- Blocked: <reason>, optional, written by the executor
- Worktree: <path, with ~/ in place of the home folder>, optional, written by older versions of cstack when a unit ran in a child worktree, never by a person
Free notes come after these lines.
A unit declares no files and no tests. Its implementer writes the code and the tests in the order it wants, and it may change files that the unit does not name.
Each unit commit carries the trailer "Cstack-Unit: <n>" in the final paragraph of its message, together with any other trailer such as Co-Authored-By. git does not read a trailer outside the final paragraph. A commit with two Cstack-Unit lines counts for both units. -->

### Unit 1: Move the put-back of cstack marker fix into the temporary patch module
- Minimum code: Move the functions `fingerprintsOf()` and `putBack()` from `cstack/src/commands/marker-fix.ts` to `cstack/src/temporary-patch.ts`, and export both. `putBack()` gets a new parameter `prefix`, right after `io`, and uses it at the start of its message on standard output instead of the constant of `marker-fix.ts`. `marker-fix.ts` imports both functions from `../temporary-patch.js` and passes its own prefix, `cstack marker fix: `, so its output stays the same word for word. Change no behaviour. This unit adds no test: `cstack/test/marker-fix.test.ts` and `cstack/test/temporary-patch.test.ts` must pass with no change, and `npm run typecheck` must pass in `cstack/`.
- Refactor: none.
- Commit message: refactor(cli): move the put-back of cstack marker fix into the temporary patch module
- Depends on: none

### Unit 2: Give the git apply calls of the checks a time limit and the patch as a file
- Minimum code: In `cstack/src/temporary-patch.ts`, export `GIT_APPLY_TIMEOUT_MS = 60_000`. Add `gitTimeoutMs?: number` to `TemporaryPatchOptions`, with the comment "How long each `git apply` may run. Tests make it short.", and use `GIT_APPLY_TIMEOUT_MS` when it is missing. Add the result kind `{ kind: "timed out"; says: string }` to `TemporaryPatchResult`, and make `run` of the kind `not back` optional, because an apply that runs out of time leaves no test run. `applyCopy()` passes `timeout: <the limit>` and `killSignal: "SIGKILL"` to `spawnSync`. A call ran out of time when its `error` has the code `ETIMEDOUT`. The text for a call that ran out of time is "`<command>` did not end within <the limit divided by 1000> seconds, so cstack stopped it.", so with the real limit it reads "`git apply --check` did not end within 60 seconds, so cstack stopped it." and with a limit of 500 ms it reads "... within 0.5 seconds ...". The commands are named `git apply --check`, `git apply` and `git apply -R`. In `underLock`, take the fingerprints and write the marker right after `beforeApply`, as today's lines 286 to 292 do, and only then run the check as `applyCopy("--check")`. Remove the call that sends the patch through standard input: no call of the module passes `input` any more. Above the check, write a `WHY:` comment: the check reads the copy of the patch as a file, because under load Node sometimes never finished writing a large standard input and git then waited forever (ticket #242), and each call has a time limit for any other cause. When the check runs out of time, remove the marker and return `{ kind: "timed out", says: <the text for git apply --check> }`. When it refuses the patch, remove the marker and return `does not apply` with `gitText()` of its result, as today. When the apply runs out of time, call `writeLeft(marker, root, o.watched)`, then take the watched files that differ from their fingerprints with `differingFiles()`. When none differs, remove the marker. Otherwise call `putBack(io, prefix, root, marker, <those files>)`, which copies them back and removes the marker when every file is back. When every file is back, return `{ kind: "timed out", says: <the text for git apply> }`. When `putBack()` returns files, print `<prefix><the text for git apply>` and then `<prefix><o.words.notBack(marker, files)>` on the error output, keep the marker, and return `{ kind: "not back", files }`. When the reverse apply after the tests runs out of time, print `<prefix><the text for git apply -R>` and a new line instead of `<prefix>git apply -R says: ...`, and keep the rest of that branch as it is. The signal handler keeps calling `applyCopy("-R")`, so it gets the same limit. In `cstack/src/publish/new-tests.ts` and `cstack/src/publish/old-tests.ts`, add `gitTimeoutMs?: number` to the options, and pass it to `runTemporaryPatch()` only when it is set. Right after the line for the kind `locked`, add: when the kind is `timed out`, `return stopHere("a git command did not end within its time limit", 5, `${PREFIX}${result.says} Every file is back. Nothing was pushed.\n`)`. In `cstack/src/commands/publish.ts`, add `gitTimeoutMs?: number;` to `PublishDeps`, with the comment "How long each `git apply` of the checks may run. Tests make it short.", and add it to `checkOptions` only when it is set. Do not change `cstack/src/manifest.ts`.
- Refactor: none.
- Commit message: fix(cli): give the git apply calls of the checks at the push a time limit and the patch as a file
- Depends on: 1

Tests of `cstack/test/temporary-patch.test.ts`. Add a new `describe` block named "the time limit of git apply" at the end of the file, and change no existing case. Give it its own helpers. Its repository is built like `repo()` of the block "the temporary patch", and its options like `options()` there, with `gitTimeoutMs: 500` and `test.script` set to `touch <out>/ran`. Each case writes a fake `git` into a new temporary folder outside the repository. The fake is a `/bin/sh` script that ends with `exec '<full path of the real git>' "$@"`, and the real path comes from `command -v git`. The fake never calls `git` by name. Each case puts the folder first with `vi.stubEnv("PATH", ...)` and calls `vi.unstubAllEnvs()` in a `finally` block. Give each case a timeout of 30 seconds, because the old code blocks on the fake.
1. "stops a git apply --check that does not end, removes the marker and leaves every file as it was". The fake runs `exec sleep 10` when its first two arguments are `apply` and `--check`. Check that the result equals `{ kind: "timed out", says: "`git apply --check` did not end within 0.5 seconds, so cstack stopped it." }`, that the call took less than 5 seconds, that the fingerprints of both watched files are as before, that the marker does not exist, and that `ran` does not exist.
2. "stops a git apply that does not end, puts the files back and removes the marker". When its first two arguments are `apply` and `--recount`, the fake first runs the real git with all its arguments, then `exec sleep 10`. Check the kind `timed out` with "`git apply` did not end within 0.5 seconds, so cstack stopped it.", that `src/a.ts` holds `original\n` again, that the marker does not exist, and that `ran` does not exist.
3. "stops a git apply -R that does not end and keeps the marker with the fingerprints as left". The fake runs `exec sleep 10` when its first two arguments are `apply` and `-R`. Check the kind `not back` with the files `["src/a.ts"]`, that the error output contains "tp: `git apply -R` did not end within 0.5 seconds, so cstack stopped it.\n", that `marker.json` of the marker exists and holds `left`, that `src/a.ts` still holds `patched\n`, and that `ran` exists.
4. "gives git apply --check the copy of the patch in the marker as a file". The fake appends its arguments, joined by spaces, as one line to a log file outside the repository, then runs the real git. After a run that ends with the kind `back`, check that the log holds the line `apply --check --recount <the marker folder>/break.patch`, and that no line ends with ` -`.

Tests of `cstack/test/publish.test.ts`. Add a new `describe` block named "cstack publish stops a git apply that does not end" at the end of the file, and change no existing case. Give it its own helpers, built like `envWith()` and `change()` of the block "cstack publish runs the new tests on the old code before the push": the same `onMain`, the settings with `env.runner.commands`, and the scenario of `gh pr create`. The branch changes `src/value.txt` to `bad\n` and adds `test/new.test.ts` with the line `case value changed: src/value.txt holds bad`. Install the fake `git` as in the temporary patch tests, with `vi.stubEnv("PATH", ...)`, because the checks start git with the environment of the process. Call `publish(["--plan", PLAN_PATH, "--grace", "0"], io, { ...env.deps, gitTimeoutMs: 500 })`, and measure the time of that call alone. The fake sleeps with `exec sleep 20`.
5. "exits with 5 within the time limit when git apply --check does not end, names the command and leaves the files of the branch as they were". The fake sleeps when its first two arguments are `apply` and `--check`. Check the exit code 5, that the error output contains "cstack publish: `git apply --check` did not end within 0.5 seconds, so cstack stopped it. Every file is back. Nothing was pushed.", that the call took less than 15 seconds, that `git status --porcelain` prints nothing, that `src/value.txt` holds `bad\n`, that the marker `publish-pending` of the run folder does not exist, that the remote received no push of the branch, and that `newTests.result` of `publish.json` is `stopped`.
6. "exits with 5 and keeps the marker when git apply -R does not end". The fake sleeps when its first two arguments are `apply` and `-R`. Check the exit code 5, that the error output contains "cstack publish: `git apply -R` did not end within 0.5 seconds, so cstack stopped it.", that the call took less than 15 seconds, that `marker.json` of the marker `publish-pending` exists, and that the remote received no push of the branch.

Before the commit, run `cstack/test/temporary-patch.test.ts`, `cstack/test/publish.test.ts`, `cstack/test/marker-fix.test.ts`, `cstack/test/new-tests.test.ts` and `cstack/test/old-tests.test.ts`, then `npm run typecheck` in `cstack/`. When a file fails during a busy moment of the machine, run it alone before you look for a bug.

### Unit 3: Tell the publish guide what to do after a git command runs out of time
- Minimum code: In the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md`, add one paragraph right after the first paragraph of the section, which ends with "name the marker folder and those files in the failed report.". The new paragraph is, word for word: "When the reason says that a git command did not end within its time limit, cstack stopped that command. When every file is back, run `cstack publish --plan <plan file>` once more. When it stops again, submit a failed report that names the git command." Keep one blank line before and after it, and change no other sentence of the guide. Add a new `describe` block named "publish guide: a git command that runs out of time" at the end of `cstack/test/guides/publish-guards.test.ts`, with one case "the part on exit codes 4 and 5 says to run cstack publish once more when a git command did not end within its time limit". It uses the helpers `guide()` and `section()` of that file and checks that the section "Exit codes 4 and 5" contains the new paragraph word for word. Before the commit, also run `cstack/test/skill-size.test.ts` and `cstack/test/e2e/no-orca.test.ts`, which `cstack/scripts/check-wording.ts` does not cover.
- Refactor: none.
- Commit message: feat(skill): tell the publish guide what to do when a git command of a check runs out of time
- Depends on: 2

## Documentation duties

- Manifest: does not apply, because the meaning of code 5 of `cstack publish` already names a git command of a check.
- Guide: applies, written to the section "Exit codes 4 and 5" of `cstack/guides/resolve-issue/publish.md`, by Unit 3.
- Code comment: applies, written as the `WHY:` comment above the check in `cstack/src/temporary-patch.ts`, by Unit 2. It says why the check reads the patch from a file and why each call has a time limit.
- README: does not apply. The entry of `cstack publish` at line 97 of `README.md` lists only some causes of code 5, and its sentences stay true, as ticket #236 also decided for the reads of `HEAD`. #249 also rewrites that line, so a change there would conflict.
- Decision record: does not apply. The time limit follows the precedent of `createRunner()` in `cstack/src/orca/run.ts`, and no new structural decision comes with this ticket. The rule of ADR-PVL-B on putting files back stays true, and its function is now shared.
- Ticket comment: applies, written to #242 when the pull request is open. It says what the try to reproduce found, that the check now reads the patch from a file, and that the three `git apply` calls stop after 60 seconds with code 5.
- Dependent tickets: applies. A comment on #262, which writes the new deliver guide, asks it to keep the advice of the new paragraph of the publish guide. A comment on #264, the release of 0.8.0, asks its release notes to name the time limit and the end of the hang.
- Specification page: does not apply, because the user stories of `docs/projects/agents-run-the-ticket.md` stay true.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: Also remove the cause of the hang

I reproduced the hang. Under load, Node sometimes neither finishes writing the patch to the standard input of `git apply --check` nor closes it, so git waits forever. Given as a file path, the same patch never hung. Besides the time limit that the ticket asks for, should the check also read the patch from the copy in the marker, as the apply and the reverse apply already do?
- For: the user
- Answer: yes. The user chose "Oui, corriger aussi la cause (recommandé)", through the coordinator, on 2026-12-15.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- `runTemporaryPatch()` writes the marker before the check, and `git apply --check` reads the copy `break.patch` of the marker as a file path instead of its standard input. A check that refuses the patch or runs out of time removes the marker again. Blocking question: 1

## Review log

### Impact notes

- `runTemporaryPatch()` has two callers only, `cstack/src/publish/new-tests.ts` and `cstack/src/publish/old-tests.ts`. Both now handle the new kind `timed out`. Both already turn `not back` into exit code 5, and `run` of that kind is now optional, which neither caller reads.
- `putBack()` and `fingerprintsOf()` moved to `cstack/src/temporary-patch.ts`. Their only other user is `cstack/src/commands/marker-fix.ts`, which passes its own prefix. Its tests (`cstack/test/marker-fix.test.ts`) exercise the output.
- The usual companions of `cstack/src/temporary-patch.ts` are its test file and the two check files, all touched. `cstack/src/manifest.ts` already names a git command of a check under code 5, so it stays.
- ADR-PVL-B (put files back only when they are as cstack left them) still holds, because the apply timeout uses the same `putBack()`.
- Tests to run: `cstack/test/temporary-patch.test.ts`, `cstack/test/publish.test.ts`, `cstack/test/marker-fix.test.ts`, `cstack/test/new-tests.test.ts`, `cstack/test/old-tests.test.ts` and `cstack/test/guides/publish-guards.test.ts`.

### Findings of the four reviewers

- Correctness: no finding at confidence 80 or above. One note at about 40, declined: in the test "stops a git apply that does not end", the fake `git` runs the real git as a child before `exec sleep`, so on a very busy machine a slow real git could outlive the 0.5-second limit. The plan measured at most 44 ms per call, and the plan fixes this shape of fake, so it stays.
- Security: no finding at confidence 80 or above. One note at about 30, declined: a wrapper `git` that does not use `exec` would not be stopped by `SIGKILL`. The real git and the test fakes use `exec`.
- Conventions and abstractions: no finding at confidence 80 or above.
- Simplicity: nothing to cut.

No fix was needed.

Independent review: no fix and no change of the branch. The reviewer found no bug, no missing acceptance criterion, no security problem and no broken convention. It raised three judgment calls, for the pull request body. First, the check of the old tests has no publish-level test for a git command that runs out of time, but it shares `runTemporaryPatch()` and the same one-line handling with the check of the new tests. Second, when the apply runs out of time and every file is put back, `putBack()` prints its "put back these files" line on standard output and the timeout message follows on the error output, so they repeat each other a little. Third, the git calls of `cstack marker fix` still have no time limit, as the plan decided.

<phase review findings and fixes; phase independent-review: fixes and judgment calls>

## Briefing

### What you should know about what was built

The three `git apply` calls of the checks in `cstack publish` now stop after 60 seconds. These calls are the check, the apply and the reverse apply. A stop ends with exit code 5 and a message that names the git command. The check also reads the patch from its copy in the marker instead of standard input, which removes the cause of the hang I reproduced. The work does what the ticket asked. I ran the eight new test cases, the four test files around the change and the type check again, and all of them pass.

**What you need to do.**

- Merge the pull request yourself once its checks are green. The branch already contains the merge of the ticket that tells a git failure from a real "no" (#243), so it should need no update, unless something else lands on `main` first.

**What to watch.**

- If a run ever prints that a `git apply` "did not end within 60 seconds", it is not the cause we know, because the check now reads a file. Write it down, because that would be a new cause worth a look.
- A cstack that is killed during the check, for example with Ctrl-C, now leaves a marker while no patch is applied. The next `cstack publish` refuses to start until `cstack marker fix` runs, and that command removes the marker at once. This is safe, but it may surprise an agent.

#### Details

The build follows the plan. `runTemporaryPatch()` writes the marker first (`cstack/src/temporary-patch.ts`, line 296), then runs the check on the copy `break.patch` through `applyCopy("--check")` (line 303). `applyCopy()` passes `timeout` and `killSignal: "SIGKILL"` to `spawnSync` (line 286), and a time-out is detected by the error code `ETIMEDOUT` (line 287). Both checks turn the new kind `timed out` into exit code 5 (`cstack/src/publish/new-tests.ts`, line 224, and `cstack/src/publish/old-tests.ts`, line 211). I checked the result myself on 2026-12-15. The cases that match "time limit" or "does not end" in `cstack/test/temporary-patch.test.ts`, `cstack/test/publish.test.ts` and `cstack/test/guides/publish-guards.test.ts` gave 8 passes. The full files `temporary-patch.test.ts`, `marker-fix.test.ts`, `new-tests.test.ts` and `old-tests.test.ts` gave 74 passes. `npm run typecheck` printed no error.

Only the user merges the pull request, so the merge is the one action left for a person. The merge base of `HEAD` and `origin/main` is 1d2488cd, which is the merge of #243 and the tip of `main` as this clone last fetched it. `git merge-tree` reports a clean merge. So the conflict at the end of `cstack/test/publish.test.ts` that the decisions expected does not arise, unless `main` moves again before the push. By default, `cstack publish` brings the branch up to date anyway.

A message that a `git apply` ran out of time now points to a cause other than standard input. The try to reproduce saw no hang in 8,000 calls with the patch as a file path. So such a message in a real run is worth a note in the retrospective with the full output, instead of a silent retry. By default, the guide tells the agent to run `cstack publish` once more, which is the right first step.

The marker is now written before the check. The signal handler is registered only after the apply (line 326), and `spawnSync` blocks the event loop during the check. So a cstack killed during the check leaves a marker with no patch applied. `cstack marker fix` then finds no differing file and removes the marker. The advice before the plan already named this window, and the same short window already existed between `writeMarker()` and the apply. This is non-blocking, and nothing needs to change.

The kill at the time limit stops only the direct child of `spawnSync`. A wrapper script that starts the real git without `exec` would leave the real git running after cstack moves on. I checked this machine on 2026-12-15. `/usr/bin/git`, the stub of Apple, replaces itself with `/Library/Developer/CommandLineTools/usr/bin/git`: the process list showed the real git with the calling shell as its parent. `/usr/local/bin/git` and `/opt/homebrew/bin/git` are binaries. So no wrapper is in the way here, and `spawnSync` returns at the limit in any case, as the check before the plan showed. I left this point out of the short version.

The earlier questions are resolved. Blocking question 1, to read the patch from a file, was answered yes and is built at lines 301 to 307 of `cstack/src/temporary-patch.ts`. The reuse of `putBack()` was answered yes and is built: `fingerprintsOf()` and `putBack()` moved to `cstack/src/temporary-patch.ts`, and `cstack/src/commands/marker-fix.ts` imports them (line 9) and passes its own prefix (line 74). Its tests pass with no change. The missing time limit of `cstack marker fix` stays a note and not a question, as decided.

I agree with the three judgment calls of the independent review. The check of the old tests has no publish-level test for a time-out, but its handling is the same single line as the check of the new tests, and both go through the same `runTemporaryPatch()`. The put-back line on standard output and the time-out message on the error output repeat each other a little, which is cosmetic. The git calls of `cstack marker fix` keep no time limit, as planned.

The lines quoted under `## Facts` no longer match the code after the build, for example line 284 of `cstack/src/temporary-patch.ts`. This has no effect, because cstack checks the sourced facts only when the plan phase closes (`cstack/src/commands/next.ts`, line 162). I found no new question, so `## Non-blocking questions` stays "none".

I checked security and authorization, the data model (the marker format is unchanged, and the `left` field already existed), scale, operations and cost, and reversibility, and found nothing in them.

## Non-blocking questions

none

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: fix(cli): stop cstack publish from waiting forever on git apply

````markdown
## What this changes

`cstack publish` once waited 18 minutes for a `git apply --check` that never ended, and nothing told anyone. Now the three `git apply` calls of the checks at the push stop after 60 seconds. The run ends with exit code 5 and a message that names the git command.

I also removed the cause of the hang, which the ticket did not ask for. I reproduced it in a temporary clone. Under load, Node sometimes neither finished writing the patch to the standard input of `git apply --check` nor closed it, so git waited forever. The same patch given as a file never hung. The check now reads the copy of the patch in the marker, like the apply and the reverse apply already did. The user agreed to this change.

## What happens when a call runs out of time

- The check runs out of time: no file has changed. cstack removes the marker and exits with code 5. The message says that every file is back and that nothing was pushed.
- The apply runs out of time: cstack puts the files back with `putBack()`, the function of `cstack marker fix`, and exits with code 5. When a file cannot be put back safely, the marker stays.
- The reverse apply runs out of time: the marker stays, with the fingerprints as left, and the exit code is 5. The message now says that cstack stopped the command.

The time limit is one constant, `GIT_APPLY_TIMEOUT_MS`, in `cstack/src/temporary-patch.ts`. Only tests change it, through an optional `gitTimeoutMs`. The exit code 5 of `cstack publish` already covered a git command of a check, so `cstack/src/manifest.ts` does not change.

## Files

- `cstack/src/temporary-patch.ts`: the time limit, the new result kind `timed out`, the check that reads a file, and `putBack()` moved here from `cstack marker fix`.
- `cstack/src/commands/marker-fix.ts`: it uses the moved function, and its output is the same word for word.
- `cstack/src/commands/publish.ts`, `cstack/src/publish/new-tests.ts`, `cstack/src/publish/old-tests.ts`: they pass the option and turn `timed out` into code 5.
- `cstack/guides/resolve-issue/publish.md`: one paragraph in "Exit codes 4 and 5" that says to run `cstack publish` once more and to submit a failed report when it stops again.
- Tests in `cstack/test/temporary-patch.test.ts`, `cstack/test/publish.test.ts` and `cstack/test/guides/publish-guards.test.ts`. A fake `git` that sleeps proves each case.

## Judgment calls from the independent review

The independent reviewer changed nothing and found no bug. It raised three points.

1. The check of the old tests has no publish-level test for a git command that runs out of time. It shares `runTemporaryPatch()` and the same one-line handling with the check of the new tests, so the risk is low.
2. When the apply runs out of time and every file is put back, `putBack()` prints its "put back these files" line and the timeout message follows. They repeat each other a little.
3. The git calls of `cstack marker fix` still have no time limit. The plan decided to leave them.

The branch was rebased onto `main` after #243 merged, with no conflict. The plan file is `docs/plans/2026-12-15-242-stop-cstack-publish-from-waiting-forever-on-git-apply.md`.

Fixes #242
````

## Documentation

- Ticket #242: a comment saved as a waiting comment with `--after-publish`. `cstack publish` posts it with the pull request link once the checks are green.
- Dependent ticket #262: a comment that asks the new deliver guide to keep the advice of the new paragraph of the publish guide. Link: https://github.com/gambitl/claude-code-stack/issues/262
- Dependent ticket #264: a comment that asks the release notes of 0.8.0 to name the time limit and the end of the hang. Link: https://github.com/gambitl/claude-code-stack/issues/264
- Guide: `cstack/guides/resolve-issue/publish.md`, section "Exit codes 4 and 5", written by Unit 3.
- Code comment: the `WHY:` comment above the check in `cstack/src/temporary-patch.ts`, written by Unit 2.
- Decision record, manifest, README and specification page: not applicable, as the plan says.

## Executor notes

- The harness forced an interim report with "[handback-send-enforce] Your report has not been delivered" while the independent reviewer still ran in the background. The coordinator then relayed the reviewer's report and I went on from phase 8.
- The unit 2 text names the branch for the kind `timed out` only in `new-tests.ts`. The implementer added the same line to `old-tests.ts`, because that caller would otherwise misread the new kind. The plan text was incomplete there.

## Hand-off log

- 2026-12-15, executor run 1 (continued): ran the four reviews, the independent review, the update of the branch (rebase onto main with no conflict, typecheck and tests green), the documentation (comments on #242 as a waiting comment, #262 and #264), the briefing and the pull request draft. Returned an interim report at phase 8, then the done report.
- 2026-12-15, executor run 1: moved ticket #242 to "in progress" with cstack tracker move, ran npm ci in cstack/ (node_modules was missing), and built units 1, 2 and 3 with fresh implementers. All three units have a commit with their Cstack-Unit trailer. No unit was stuck.

<one entry per executor run, dated: what the run did and which report it returned. The user's answers go in "Decisions", not here.>

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

I have no question that needs your answer before the plan.

**I will do this unless you say no.**

- I will also make `git apply --check` read the patch from its copy in the marker, as the apply and the reverse apply already do. I reproduced the hang, and it only happens when the patch goes through standard input. So the marker is written before the check, and it is removed again when the check refuses the patch or runs out of time. The 60-second limit stays, for any other cause.
- When the apply runs out of time, I will put the files back with the function that `cstack marker fix` already uses, right after I write the fingerprints "as left". I will not write a second copy routine. The rule of ADR-PVL-B then stays in one place, and the plan needs no exception to it.

**I checked it myself.**

- With the patch on standard input and eight processes at once, the check hung 10 times, then 14 times, out of 8,000 calls. Given as a file path, it never hung.
- `spawnSync` with a `timeout` and `SIGKILL` returns at the limit, even when a child of a fake git script keeps the pipes open. It took 503 ms for a limit of 500 ms.

**Good to know.**

- Line 284 of `temporary-patch.ts` is the only place in `cstack/src` that gives a program its input through standard input, so this trap exists nowhere else.
- In the fake git of the tests, write `exec sleep`, so that the kill also stops the sleep and leaves no stray process behind.
- A cstack killed during the check now leaves a marker with no patch applied. `cstack marker fix` then finds every file unchanged and removes the marker at once.

#### Details

Reading the patch from a file is blocking, because the answer changes what the ticket builds. A test answered it: the try to reproduce, under "Code mapping", saw 10 and then 14 hangs out of 8,000 calls with the patch on standard input (`cstack/src/temporary-patch.ts`, line 284), and none with the patch as a file path. I keep the recommendation of the draft. I put it with the defaults and not with the questions, for four reasons. It changes no acceptance criterion, no signature, no message and nothing else that the ticket fixes. It can be undone in one commit. It touches none of the four topics of the epic decision 2. And step 1 of the ticket itself asks to find the cause. So Question 1 can count as answered "yes" when the user's reply does not object, and the line under "Changes to what the ticket fixes" describes an internal order, not something the ticket fixes. The change moves `writeMarker()` (line 288) before the check, so the fingerprints are also taken before it. A check that refuses the patch or runs out of time must remove the marker, as a failed apply already does (lines 292 to 295). I rejected a separate temporary patch file outside the marker. It would keep the old order, but it adds a second copy of the patch and its own cleanup, for no gain. `writeMarker()` cannot fail on a missing patch file before the check, because `cstack publish` already refuses tracked files with uncommitted changes (`cstack/src/commands/publish.ts`, line 117). By default, the plan makes this change.

A cstack that dies during the check now leaves a marker while no patch is applied. `spawnSync` blocks the event loop, so no signal handler runs during the check. The next `cstack publish` then refuses to start until `cstack marker fix` runs. That command finds no differing file and removes the marker (`cstack/src/commands/marker-fix.ts`, lines 86 to 98). The same short window already exists today, between `writeMarker()` and the apply. This is non-blocking.

The put-back after an apply that runs out of time is non-blocking, because the files end up the same either way. The draft decision writes new copy code and claims an exception to ADR-PVL-B. `putBack()` in `cstack/src/commands/marker-fix.ts` (line 56) already does this job. It copies a file back only when the file equals its `left` fingerprint, it deletes a file that did not exist before, and it removes the marker when every file is back. If `runTemporaryPatch()` calls `writeLeft()` right after the kill and then `putBack()`, every differing file equals `left`. So `putBack()` copies all of them, and the rule of ADR-PVL-B is kept instead of bypassed. To avoid an import cycle, move `putBack()` and the helpers it needs into `cstack/src/temporary-patch.ts`, which `marker-fix.ts` already imports from (line 9). Its message to standard output then needs the prefix and the words of the caller. This touches `marker-fix.ts`, which no other ticket of the wave names in its risks. By default, the plan reuses `putBack()`.

I checked the time limit of `spawnSync` with a child that keeps the pipes open, in a scratch folder outside the repository, on Node 26.10.0. I ran `sh -c "sleep 5; echo x"` and `sh -c "exec sleep 5"`, each with 200,000 bytes on standard input, `timeout: 500` and `killSignal: "SIGKILL"`. Both calls returned after 503 ms, with `status` null, `signal` `SIGKILL` and the error code `ETIMEDOUT`. So a fake git written as a shell script is enough for the tests. Without `exec`, the orphaned `sleep` keeps running until it ends by itself, and four runs share this machine. To tell a time-out from another kill, the code can read the error code `ETIMEDOUT` rather than the signal alone.

A search of `cstack/src` for `spawnSync`, `execFileSync` and `execSync` calls with an `input` option finds only line 284 of `temporary-patch.ts`. So no other command carries the same hang.

The draft lists the missing time limit of `cstack marker fix` as non-blocking. It is not a question for anyone, because that command reads the patch from a file, which never hung. I keep it as a note, and it does not go into the pull request as a question.

Locked decisions that I did not reopen: epic decision 2, on when a run stops for the maintainer, and ADR-PVL-B, on how `cstack marker fix` puts files back. I checked security and authorization, the data model (the marker format does not change), scale, operations and cost, and reversibility, and found nothing in them.

### Open questions and answers

The ticket, the decisions of epic #245 and the brief of the run settle most of the open points. The brief leaves the value of the time limit to the run. That value and the other defaults (the way tests set a short limit, the kill signal, what happens to the files at each of the three time-outs, the manifest and the guide) are written under `## Decisions` as assumptions not asked.

**Blocking question 1** (blocking, because the answer changes what is built). Recommended answer: yes. I checked it: the try to reproduce, under "Code mapping", made the check hang 10 and then 14 times out of 8,000 calls with the patch on standard input, under the load of eight processes. A `sample` of a hung git showed it in `read()` on its standard input. The same patch given as a file path never hung in 8,000 calls under the same load, and the apply and the reverse apply already read it that way. The change is small: the marker, which already holds the patch as `break.patch`, is written before the check instead of after it. The time limit stays, because it protects `cstack publish` from any other cause.

The user answered Blocking question 1 with "Oui, corriger aussi la cause (recommandé)", through the coordinator, on 2026-12-15.

**Reuse the put-back of `cstack marker fix` when the apply runs out of time** (non-blocking, raised by the advice before the plan). Recommended answer: yes, move `putBack()` into `cstack/src/temporary-patch.ts` and call it from both places. The user chose "Oui, réutiliser la fonction existante (recommandé)", through the coordinator, on 2026-12-15.

**`cstack marker fix` has no time limit either** (non-blocking). It calls `git apply -R` on a file, which did not hang in the try. This is a note, not a question for anyone, so it does not go into the pull request.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
