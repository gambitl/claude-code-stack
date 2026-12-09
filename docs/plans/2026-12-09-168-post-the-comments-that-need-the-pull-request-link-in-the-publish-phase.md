# Plan: #168 — C2-6: Post the comments that need the pull request link in the publish phase

Format: cstack-plan/2
Written by: cstack 0.5.0
Date: 2026-12-09
Ticket: https://github.com/gambitl/claude-code-stack/issues/168
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/run-lessons-into-checks.md`), ADRs in `docs/decisions/`
Branch: gambitl/waiting-comments
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-09T10:31:19+01:00
Ready for review at: 2026-12-09T11:13:56+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Let a run keep a ticket comment that needs the link of its pull request, and post it once the pull request exists.

- **What the title means**: In the document phase, a run writes comments on its ticket and on the tickets that depend on it. That phase comes before the publish phase, which pushes the branch and opens the pull request. So a comment written in the document phase cannot hold the link of the pull request yet. This ticket calls such a comment a waiting comment. The run gives it to `cstack`, and `cstack` posts it in the publish phase.
- **Why we are doing it**: The runs of #97 and #104 had to leave out comments that needed the link of the pull request or of the pushed branch. The audit, which checks the steps of a run, has no way to see this case today.
- **For the user**: Every comment that a run wants to write reaches the ticket, with the link to the pull request in it.

**Goal.** This ticket lets the document phase hand a waiting comment to `cstack`, and makes `cstack publish` post it once the checks of the pull request are green.

### Where things are today (read first)

* **The document guide**: `cstack/guides/resolve-issue/document.md`. Its block of mandatory steps (lines 1 to 8) lists `cstack tracker comment` once for the ticket (line 2) and once for each dependent ticket (line 3). Line 12 says that the phase writes in the tracker with `cstack tracker comment`.
* **The comment command**: `cstack/src/commands/tracker-comment.ts` → `cstack tracker comment <key> --body-file <path> [--tracker <name>]` (line 53). It parses `--body-file` and `--tracker` (line 55). Its manifest entry is in `cstack/src/manifest.ts` (lines 255 to 257).
* **The publish step**: `cstack/src/commands/publish.ts`. It sets `record.pullRequest` after it finds or creates the pull request (line 241), and writes the publish record (line 248). It waits for the checks, writes the record again (line 268), and stops when the checks are not green (line 269). On success, it prints the link (line 273). `writePublishRecord()` lives in `cstack/src/publish/record.ts` (line 31).
* **The publish guide**: `cstack/guides/resolve-issue/publish.md`. Step 2 of "Exit code 0" already adds the link of the pull request to the decision records of a documentation tool, after the checks are green.
* **The run folder**: `runFolder()` in `cstack/src/run-state.ts` (lines 93 to 95) gives `<common git dir>/cstack/runs/<plan>`. #147 makes a hook refuse every write of an agent into `.git/cstack/`, so only a `cstack` command can keep a file there.
* **The audit**: `cstack/src/audit/evaluate.ts` can prove a step from a record of the run folder, with the evidence `run state` (line 17). The saved runs of a unit are proved that way (line 225). The conditions of the steps of a guide are read in `cstack/src/audit/conditions.ts` (line 61) and applied in `kindOf()` (`evaluate.ts`, lines 99 to 110).
* **The tests that read the words of the guides**: `manifest.test.ts`, `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts`, `skill-size.test.ts` and `e2e/chain.ts`. Run them on the new sentences before your plan fixes their words.
* **The specification**: US-4 in `docs/projects/run-lessons-into-checks.md`, decisions 6 and 12 of its section 9, and the candidate ADR-RLC-C.

### Scope

1. Add a way to hand a waiting comment to `cstack`, for example a flag of `cstack tracker comment`. It saves the key of the ticket, the tracker and the text in the run folder, and posts nothing yet.
2. The text can hold a placeholder for the link of the pull request. `cstack` replaces it with the real link when it posts the comment.
3. After the checks are green, `cstack publish` posts each waiting comment, with the same client that `cstack tracker comment` uses. It records each posted comment in the publish record.
4. When the checks are not green, `cstack publish` posts nothing, and the comments wait for the next publish. A comment that was posted is never posted twice.
5. When a post fails, `cstack publish` says which comment failed, and keeps it for the next publish. The pull request stays open.
6. `cstack audit` shows each waiting comment as a step of the publish phase, proved by the publish record.
7. Say this in the document guide and in the publish guide, in two sentences at most in total.
8. Update `README.md` and `cstack/src/manifest.ts`.
9. Write `docs/decisions/ADR-RLC-C-where-a-comment-waits-for-the-pull-request.md`. It compares a line of the "Documentation" section, a file that a `cstack` command keeps in the run folder, and the notes of the executor. Link it from section 9 of the specification and from #160.

### Acceptance (TDD)

* The test of the comment command: write first a case that hands a waiting comment to `cstack`. Check that it is saved in the run folder and that nothing reaches the tracker. See it fail, then pass.
* `cstack/test/publish.test.ts`: after green checks, the waiting comment is posted once, with the link of the pull request in place of the placeholder.
* The same file: a second `cstack publish` does not post it again.
* The same file: when a post fails, the message names the comment, and the next publish posts it.
* The test of the audit: a waiting comment shows as a step of the publish phase, done when the publish record holds it.
* Negative: a waiting comment is never posted when `cstack publish` stopped before the checks were green.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: M** · Blocked by: #141, #143, #144, #145, #167 · Feeds: none

---

### CTO review — cstack keeps the comment and posts it after green checks (2026-12-05)

1. A `cstack` command keeps the waiting comment in the run folder, and `cstack publish` posts it once the checks are green. An agent cannot write there itself, because the hook of #147 refuses it. The user decided this on 2026-12-05.
2. The plan format stays at version 2 until #148, so the waiting comment never goes into a new section of the plan file.
3. #141, #144 and #167 change `cstack/src/commands/publish.ts`, #144 changes the publish guide, and #143, #144 and #145 change `cstack/src/manifest.ts` and the output of the audit. So this ticket waits for all of them.

### Decisions already taken upstream

The parent epic is #160, "Epic: Turn run lessons into checks" (https://github.com/gambitl/claude-code-stack/issues/160). Its specification page is `docs/projects/run-lessons-into-checks.md`. The epic holds this decisions block, copied word for word.

**Decisions taken on 2026-12-05.**

1. The nine tickets of the digest form this new epic, apart from epic #137.
2. Epic #137 goes first. A ticket that changes a file that an open ticket of #137 also changes waits for that ticket, even when it changes one line.
3. US-5 waits for #148.
4. US-6 belongs to this epic, although it serves only this repository.
5. US-9 refuses only a hash that can be reached neither from `HEAD` nor from the target branch.
6. The guide text of US-4 is two sentences at most.
7. Each ticket that ends a temporary text of the digest removes it in the same change. US-5 removes the sentence of proposals 1 and 3 from the `plan` guide. US-7 removes the sentence of proposal 6 from the prompt of the reviewer. US-6 makes the paragraph of proposal 10 in `CLAUDE.md` name the script.
8. US-8 checks one pattern only. A pattern reads the subject of a commit, not its files, so a `docs:` commit that changes code still passes. The pattern of this repository requires a scope for every type except `docs` and `chore`.
9. When version 3 of the plan format ships, `cstack` refuses a plan of version 2 for a run, as #98 did for version 1. `cstack audit` and `cstack measure` still read it.
10. The command of US-7 runs the test suite itself, and the prompt of the reviewer gives that call a long time limit.
11. The message of each new done check says what to write in the plan file to fix it. Each ticket that adds a done check updates the simulated runs of `cstack/test/e2e/`.
12. A `cstack` command keeps a waiting comment of US-4 in the run folder, and `cstack publish` posts it once the checks are green. An agent cannot write there itself, because the hook of #147 refuses it.
13. A change to `README.md` does not make a ticket wait for another one, because each ticket changes a different paragraph.
14. Inside this epic, the tickets that change the same file also wait for each other, except for the separate entries of `cstack/src/manifest.ts`.
15. A refused commit subject of US-8 stops the run with a needs-decision report, because only the user may rewrite the history of a run.

**ADR candidates.** The ticket that implements each one creates it. None of them exists yet in `docs/decisions/`. This ticket creates ADR-RLC-C.

- ADR-RLC-A records version 3 of the plan format, and how a behaviour rule names its unit and its case. Its status is "to create", and #169 creates it.
- ADR-RLC-B records how the independent reviewer hands its result to the run. Its status is "to create", and #166 creates it.
- ADR-RLC-C records where a comment that needs the pull request link waits, and who posts it. Its status is "to create", and #168 creates it.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. The test of the comment command: write first a case that hands a waiting comment to `cstack`. Check that it is saved in the run folder and that nothing reaches the tracker. See it fail, then pass.
2. The same file: a second `cstack publish` does not post it again.
3. Negative: a waiting comment is never posted when `cstack publish` stopped before the checks were green.

## Dependencies

clear

## Code mapping

The code was read on `main` at commit `22513b7`, after #167, #185 and #186 merged. The line numbers below are those of that commit.

**Entry points.**

- `cstack tracker comment` lives in `cstack/src/commands/tracker-comment.ts`. `trackerComment()` (line 54) parses `--body-file` and `--tracker` with `parseTrackerArgs()` (line 55). It checks the key, then that the body file is readable (line 66), then `problemWith()` (line 40): the real path must be inside the repository or a temporary folder, not empty, and at most 65,536 bytes. Only then does it open the tracker with `openTracker("comment", …)` and call `addComment(key, path)` (line 86). With no logged-in client, `refuseWithoutClient()` of `cstack/src/tracker/open.ts` still checks the key, then throws the exit code 4. Its deps are `TrackerDeps` (`cwd`, an async `Runner`, `env`) from `cstack/src/commands/tracker-common.ts`. `cstack/src/cli.ts` builds them with `createRunner(60000)`, which runs programs with the environment of the process.
- `cstack publish` lives in `cstack/src/commands/publish.ts`. After the forge call, it sets `record.pullRequest` (line 270) and writes the record (line 277). It waits for the checks with `waitForChecks()` (line 283), turns the outcome into a verdict with `describeOutcome()` (line 295), writes `record.checks` (line 296-297), and returns 6 or 7 when the checks are not green (line 298-301). On green checks it prints the link, the verdict and the pushes line (line 302) and returns 0. "Green" here means the outcome `passed` or `none`, the two cases of `describeOutcome()` with exit code 0. Every later failure of a forge call is a `PublishFailure`, caught at line 304, which prints the message and the summary and returns its exit code (5, 8).
- The publish record is `publish.json` in the run folder. `PublishRecord` is in `cstack/src/run-state.ts` (line 63): `pullRequest`, `pushes`, `checks?`, `oldTests?`. `readPublishRecord()` and `writePublishRecord()` are in `cstack/src/publish/record.ts` (lines 29-32). `writeFileAtomic()` (run-state.ts, line 118) writes through a temporary file and a rename. `runFolder(cwd, planFile)` (run-state.ts, line 108) gives `<common git dir>/cstack/runs/<plan file name without .md>`.
- The plan file is found by `locatePlan(cwd, planFlag)` in `cstack/src/plan/locate.ts` (line 43): `--plan` wins, then the current run of the worktree. Commands that take `--plan` are declared with `planCommand()` in `cstack/src/manifest.ts` (line 43), which adds the `--plan` flag.
- The audit lives in `cstack/src/commands/audit.ts` and `cstack/src/audit/`. `evaluatePhases()` and `evaluateSteps()` in `cstack/src/audit/evaluate.ts` print one `Line` for each phase and each mandatory step of a guide. A `Line` has a verdict (`done`, `skipped`, `out of order`), a time, and an `Evidence` (`session`, `run state`, `git`, line 18). `formatLine()` (line 22) prints it. The audit command filters out the lines of the phases that are not over with `belongsTo()` (audit.ts, line 155), which keeps a line whose text starts with `<phase>: `. It then prints extra lines that carry no verdict: `wholeFileLines`, `changedTestLines`, `oldTestLines` (from `publish.json`, in `cstack/src/audit/old-tests.ts`) and `hookLogLines`. The exit code is 1 when a printed verdict line is not `done` (audit.ts, line 178).
- The guides are `cstack/guides/resolve-issue/document.md` and `publish.md`. The document guide posts the ticket comment (line 22) and each dependent ticket comment (line 26) with `cstack tracker comment`. Its block of mandatory steps (lines 1-8) lists both calls. The publish guide's "Exit code 0" step 2 (line 25) adds the link of the pull request to the decision records of a documentation tool. Its "Exit code 1" paragraph (line 43) holds the sentence of #167 about commit subjects.

**Patterns to follow.**

- A new file of the run folder gets its reader and writer in `cstack/src/publish/record.ts`, next to `publish.json` and the test marker. The WHY comment of that file names ADR-SIC-B, which keeps `src/run-state.ts` as it is.
- The run folder is written only by `cstack` commands. The hook of #147 refuses every direct write of an agent into `<git dir>/cstack`.
- A command checks its arguments before it reads git or starts another tool, and prints its usage line exactly as the manifest writes it (`cstack/test/cli.test.ts`, `cstack/test/manifest-implemented.test.ts`).
- A command prints through `io` and returns its exit code. No code calls `process.exit()`.
- The publish tests use `makePublishEnv()` of `cstack/test/helpers/publish-env.ts`. It puts fake `gh`, `glab` and `ssh` programs first on the `PATH` of `deps.env`. The fake logs every call in `calls.log`, copies the file of each `--body-file` flag into `body-<n>`, and answers from `scenario.json`. A call with no answer in the scenario fails with exit code 1, except `gh auth status`, `gh pr list`, `gh pr view` and `gh pr checks`, which have defaults. `cstack publish` runs `gh` through `runProgram()` with `deps.env`, so a post from `cstack publish` must also run with `deps.env`, or the fake `gh` is never reached.
- The tests of the comment command use a fake `Runner` that records the calls (`cstack/test/tracker/comment-file-check.test.ts`, `setup()`).
- The GitHub client posts with `gh issue comment <n> --repo <repo> --body-file <path>` (`cstack/src/tracker/github-gh.ts`, line 188). The GitLab client posts with `glab issue note <n> -R <repo> --message <text>` (`cstack/src/tracker/gitlab-glab.ts`, line 161). The key checks of `checkedTracker()` (`cstack/src/tracker/checked.ts`, line 20) turn `12` and a link of the origin project into `#12`.

**Constraints.**

- The plan format stays at version 2 until #148, so the waiting comment never goes into a new section of the plan file (CTO review of the ticket, point 2).
- The guide text is two sentences at most in total, for the document guide and the publish guide (decision 6 of the epic, scope item 7).
- The words of the guides are read by `cstack/test/guides/tracker-writes.test.ts` (the sections "Write back into the ticket", "Hand the context down" and "Exit code 0"), `cstack/test/guides/document-guide.test.ts`, `cstack/test/manifest.test.ts` (the scan of command mentions in inline code and fenced blocks), `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts`, `skill-size.test.ts` and `e2e/chain.ts`.
- A new flag of `cstack tracker comment` changes its manifest entry (`cstack/src/manifest.ts`, lines 267-275), and the mention scan then accepts the new flag in the guides.
- #176 (pull request #204, not merged) changes the import of `reviewMarkers` and the marker block at the start of `publish()` (lines 32 and 201-204), the text of exit code 5 of `cstack publish` in the manifest (line 231), and adds a `cstack marker fix` entry before `cstack publish` in the manifest. This ticket stays away from those lines.

**Risks.**

- `cstack/src/commands/publish.ts` changed in 16 of its last 30 commits, always with `cstack/test/publish.test.ts`. Every recent ticket of this epic changed it. A merge with #176 is likely to touch the same file, so the change stays inside the end of `publish()`, after the verdict.
- `cstack/src/audit/evaluate.ts` changed in 17 commits, with `cstack/test/audit.test.ts` in 13 of them. The audit test file is large and #176 changes one of its cases. New audit cases go into their own `describe` block.
- The README paragraph of `cstack audit` (line 86) is one very long paragraph. The paragraph of `cstack publish` (line 104) and the paragraph of the tracker commands (line 102) are long too. Other tickets of the wave may change them.
- A post can fail after GitHub received it, as a 504 once showed. A comment that `cstack publish` posts and then sees as failed may be posted twice on the next call.

**Governing decisions.**

- ADR-SIC-B (`docs/decisions/ADR-SIC-B-run-state.md`): the run state lives under the common git folder, not in the plan file. `cstack/src/publish/record.ts` keeps the files of the publish step.
- ADR-SIC-F (`docs/decisions/ADR-SIC-F-tracker-access.md`): one place, `openTracker()`, picks the client for a capability and puts the checks around it.
- ADR-RQG-C (`docs/decisions/ADR-RQG-C-expected-steps-of-a-run.md`): how the audit reads the mandatory steps, proves a step from the run state or git, and leaves out the phases that are not over.
- The WHY comment of `problemWith()` in `tracker-comment.ts` (line 36): a comment file must be inside the repository or a temporary folder, so a ticket cannot make Claude post a private file.
- Decision 12 of the epic and point 1 of the CTO review: a `cstack` command keeps the waiting comment in the run folder, and `cstack publish` posts it once the checks are green.
- ADR-RLC-C does not exist yet, and this ticket writes it.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The audit matches a call to a step only on the flags that the step names, so a call with one more flag still proves the step. Source: `cstack/src/audit/match.ts`, line 80: "for (let i = 0; i < s.flags.length; i++) {"
- `cstack publish` stops with the exit code of the verdict when the checks are not green, after it wrote the record. Source: `cstack/src/commands/publish.ts`, line 298: "if (verdict.exitCode !== 0) {"
- On green checks, `cstack publish` prints the link of the pull request, the verdict and the pushes line, then returns 0. Source: `cstack/src/commands/publish.ts`, line 302: "io.stdout(`${record.pullRequest}\n${verdict.message}\n${pushesLine(record, madeNow)}`);"
- The verdict `passed` has exit code 0. Source: `cstack/src/commands/publish.ts`, line 140: "return { exitCode: 0, message: "All checks passed.", record: "passed" };"
- The link of the pull request is in the publish record before the checks are read. Source: `cstack/src/commands/publish.ts`, line 277: "writePublishRecord(folder, record);"
- The run folder is the same for every worktree of the repository and is named after the plan file. Source: `cstack/src/run-state.ts`, line 108: "export function runFolder(cwd: string, planFile: string, folders: GitFolders = gitFolders(cwd)): string {"
- A file of the run folder is written whole, through a temporary file and a rename. Source: `cstack/src/run-state.ts`, line 118: "export function writeFileAtomic(path: string, content: string | Buffer): void {"
- The comment command refuses a comment file outside the repository and the temporary folders. Source: `cstack/src/commands/tracker-comment.ts`, line 46: "must be inside the repository or a temporary folder."
- The comment command refuses a comment file larger than 65,536 bytes. Source: `cstack/src/commands/tracker-comment.ts`, line 49: "if (size > MAX_BYTES) return `the comment file ${path} is larger than ${MAX_BYTES} bytes.`;"
- The GitHub client posts a comment with `gh issue comment` and a body file. Source: `cstack/src/tracker/github-gh.ts`, line 188: "const result = await run("gh", ["issue", "comment", key.slice(1), "--repo", repo, "--body-file", path], root);"
- The tracker commands run their programs with the environment of the process. Source: `cstack/src/cli.ts`, line 78: "const deps = { cwd: process.cwd(), run: createRunner(60000), env: process.env };"
- `cstack publish` runs its programs with the environment of its deps, which the tests fill with the path of the fake programs. Source: `cstack/src/publish/program.ts`, line 21: "const r = spawnSync(command, args, { cwd: options.cwd, env: options.env, encoding: "utf8", maxBuffer: options.maxBuffer });"
- The fake programs of the publish tests fail a call that has no answer in the scenario. Source: `cstack/test/helpers/publish-env.ts`, line 122: "else answer = { stderr: program + ": no answer in the scenario for: " + line + "\\n", code: 1 };"
- The audit leaves out every line whose text starts with the name of a phase that is not over. Source: `cstack/src/commands/audit.ts`, line 156: "text === `phase ${name}` || text === `phase ${name} started` || text.startsWith(`${name}: `);"
- The audit exits with 1 when a printed verdict line is not done. Source: `cstack/src/commands/audit.ts`, line 178: "return unreadable || main.fallback || lines.some((line) => line.verdict !== "done") ? 1 : 0;"
- The hook refuses an Edit or a Write of an agent in the folder of the run records. Source: `cstack/src/hook/run-records.ts`, line 9: "This cstack run refuses an Edit or a Write in the folder of its run records."
- The skill tells the executor to try a command once more when it exits with 5. Source: `cstack/skills/resolve-issue/SKILL.md`, line 32: "- `5`: a tool failed. Read its output and try once more. If it fails again, report the problem to the user."
- The publish guide asks for a failed report on exit code 5. Source: `cstack/guides/resolve-issue/publish.md`, line 53: "Exit code `5` means that a push or a forge call failed."
- Jira and Linear reach the tracker only through Orca. Source: `cstack/src/tracker/open.ts`, line 94: "// Jira and Linear go through Orca only, so the origin remote plays no part here."
- The runner of the tracker commands passes the working folder to the program it starts, and no environment. Source: `cstack/src/orca/run.ts`, line 34: "...(cwd ? { cwd } : {}),"
- The document guide tells the agent to post a comment with its own connection when `cstack` exits with 4. Source: `cstack/guides/resolve-issue/document.md`, line 22: "If cstack exits with exit code `4`, no client can reach the tracker. Post the comment with your own connection instead."
- The publish guide ends the run with a published report when the checks still run at the timeout. Source: `cstack/guides/resolve-issue/publish.md`, line 35: "The checks still run. Submit the `published` report as above, and say that the checks still run."
- The publish guide reads exit code 4 as a missing forge client. Source: `cstack/guides/resolve-issue/publish.md`, line 53: "Exit code `4` means that the forge client is missing."

## Decisions

- This ticket builds on #167, which is merged. The line numbers of the ticket are older than #185, #186 and #167, which all changed `cstack/src/commands/publish.ts`. Read `publish.ts`, `cstack/src/publish/record.ts`, `cstack/src/commands/tracker-comment.ts`, the guides `document.md` and `publish.md`, and the audit again on `main` before the plan. #167 added a check of the commit subjects before the push. (2026-12-09, from the brief of the run)
- In `cstack/src/commands/publish.ts`, `brokenRules()` reads `commitSubjectPattern` from the settings itself, and adds the reasons of `commitSubjectProblems()` from `cstack/src/publish/commit-subjects.ts` right after the `try` block of the rule about the units. That check runs before the tests and before any forge call. Keep it where it is. (2026-12-09, from the comment of #167 on the ticket)
- The "Exit code 1" paragraph of `cstack/guides/resolve-issue/publish.md` has one sentence from #167 between the sentence about blocking questions and the sentence that asks to fix other reasons. Add the sentence of this ticket without moving it. (2026-12-09, from the comment of #167 on the ticket)
- Keep two decisions of #167. A refused commit subject always leads to a needs-decision report, because a run cannot rewrite history. The check of the commit subjects skips merge commits on purpose. (2026-12-09, from the comment of #167 on the ticket)
- #176 changes the same files and is not merged yet. Its pull request #204 changes the imports at the top of `cstack/src/commands/publish.ts` and of `cstack/test/publish.test.ts`, the text of exit code 5 of `cstack publish`, and `cstack/src/manifest.ts`. When it merges, the update-branch phase brings its changes into this branch. Keep the changes of this ticket to these files as small as the ticket allows, and add the new test cases in their own `describe` block. (2026-12-09, from the brief of the run)
- Three tickets start at the same time in Orca, each in its own worktree, and #176 has an open pull request. #197 changes the second line of the refusal of an open blocking question in `cstack/src/phases.ts`, the template `cstack/skills/resolve-issue/templates/plan.md` and their tests. #165 changes `cstack/src/phases.ts`, maybe `cstack/src/run-progress.ts` and `cstack/src/commands/next.ts`, the guide `update-branch.md` and the tests of `cstack next`. This ticket does not change their files. (2026-12-09, from the brief of the run)
- Several tickets of this wave may change `README.md` or a specification page. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-09, from the brief of the run)
- Do not change the version in `cstack/package.json`, and do not change `.cstack/settings.json`. (2026-12-09, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-09, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. It runs four of the wording checks of the test suite. (2026-12-09, from the brief of the run)
- This run uses `cstack` 0.5.0 and its skills, which the maintainer installed on 2026-12-07. Follow the installed skill and the guides that `cstack next` prints. They start every helper as a Claude Code sub-agent, and they run the units one after the other. (2026-12-09, from the brief of the run)
- A hook of the plugin guards this run. It refuses `git stash`, `git commit --amend`, `git clean`, `git restore .`, `git checkout .` and `git reset --hard` for everyone. It refuses `git push` except for the executor, and `git add` and `git commit` for the implementers. It refuses any direct change to the run records under `<git dir>/cstack`. When the hook itself fails, it asks the user. (2026-12-09, from the brief of the run)
- `cstack next` refuses to start the build until the hook has written its trace. `cstack unit green` checks a test that changed after `cstack unit red` with two extra runs. `cstack publish` runs the old version of each test that the branch changed, on the final code, before it pushes. A unit of the plan declares an intended change of an existing test with a `- Changes test:` line, and the approval gate asks each one as its own question. (2026-12-09, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator with `orca orchestration ask`, and write it in the retrospective with the tag `[guard]`. (2026-12-09, from the brief of the run)
- The retrospective lists each refusal or question of the hook and each stop of the check of the old tests, and says whether each one was right. These notes measure the guards. (2026-12-09, from the brief of the run)
- Never start an Orca worker for a helper. Never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and the commands that the guides and Orca's preamble give to talk to the coordinator. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-09, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top. Follow the guides. (2026-12-09, from the brief of the run)
- The settings of this repository declare a per-case test report, so `cstack unit break` and the check of the old tests work here. Never change `.cstack/settings.json` in this branch. (2026-12-09, from the brief of the run)
- The plan file is in format `cstack-plan/2`. (2026-12-09, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it when you can, tell the coordinator at once with `orca orchestration ask`, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. The coordinator turns each problem into a ticket. (2026-12-09, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-09, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-09, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-09, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-09, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-09, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-09, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. Give `cstack unit red` and `cstack unit green` the absolute path of the plan file, because a relative path did not work in the run of #176. (2026-12-09, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. The auto mode of Claude Code holds such a call for a permission that nobody sees. Write the literal path instead. (2026-12-09, from the brief of the run)
- Run one action per shell call when an action changes files or commits. A chain of several commits in one call makes the audit show them out of order. (2026-12-09, from the brief of the run)
- Before `cstack unit red`, make every change of an existing test that a `- Changes test:` line of the unit names. `cstack unit green` replays the copy of the test taken at the red run, so a change made after it is refused. (2026-12-09, from the brief of the run)
- When the user answers a decision after the build and the answer changes code or tests, build it as a unit of the plan, not as a fix commit. Otherwise a changed old test case is not declared, and the check of the old tests stops the push. (2026-12-09, from the brief of the run)
- The check of the old tests also puts back the old version of a fixture under `cstack/test/`. A case whose words do not change can still fail with the old fixture, so declare it in the plan with a `- Changes test:` line. (2026-12-09, from the brief of the run)
- When the check of the old tests stops the push, the blocking question in the plan quotes each case exactly as the refusal prints it: the test file in backticks, a colon, then the name of the case in quotes. Otherwise the user's "Yes" does not count. (2026-12-09, from the brief of the run)
- If the run stops on a usage limit, the user will ask to resume. Resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-09, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says. That means the blocked-ticket stop, the question round, the approval gate of the plan and a decision that a report needs. Questions after the build that can wait are not a stop, as that guide says. Never answer a question yourself. (2026-12-09, from the brief of the run)
- Orca may wake the run with an automatic message that says the coordinator stopped without answering. That message is never the user's answer, as the guide says. After a `Not a stop` message, send nothing and go on with the run. (2026-12-09, from the brief of the run)
- When the brief says to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of Orca's preamble. (2026-12-09, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English, as the conventions file `CLAUDE.md` says. (2026-12-09, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-09, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-09, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-09, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-09, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-09, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-09, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-09, from the brief of the run)
- Read `CLAUDE.md` before you start. It says how to run the tests, how long they take, which labels stand for the ticket states, and which commit address to use. (2026-12-09, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-09, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-09, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-09, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-09, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-09, from the brief of the run)
- When the run ends, whatever the ending, report to the coordinator once with `worker_done`. Say the outcome in one sentence: the pull request with its link and the state of its checks, or the reason the run stopped. Give the path of the retrospective file, and say what the user still has to do, such as reviewing or merging. Stay available afterwards, because the coordinator may ask for a branch update after another pull request merges. (2026-12-09, from the brief of the run)
- Pull request #204 of #176 is green and waits for the user's merge. It changes `cstack/src/commands/publish.ts`, `cstack/test/publish.test.ts` and `cstack/src/manifest.ts`. The user also asked #165 to add a check of the commit hashes of the plan to `cstack publish`, so #165 changes `publish.ts` too. Keep the changes of this ticket to `publish.ts` small and in a place of their own. Before `cstack publish`, update the branch from `main`, and expect a conflict in `publish.ts`. (2026-12-09, from the coordinator)
- `cstack tracker comment` gets two flags: `--after-publish` and `--plan <file>`. With `--after-publish`, the command keeps the comment for `cstack publish` and posts nothing. `--plan` works only with `--after-publish`. The usage line becomes `cstack tracker comment <key> --body-file <path> [--tracker <name>] [--after-publish] [--plan <file>]`, and the manifest entry lists both flags and the tickets 25, 26 and 168. Unit 1 builds this. (2026-12-09, the user, through the coordinator)
- The placeholder for the link of the pull request is `{pull-request}`. When `cstack publish` posts a waiting comment, it replaces every `{pull-request}` of the text with the link of the pull request, the value of `pullRequest` in `publish.json`. Unit 2 builds this, with the case "cstack publish posts the waiting comments > posts a waiting comment once after green checks, with the link of the pull request in place of {pull-request}". (2026-12-09, the user, through the coordinator)
- With `--plan` and no `--after-publish`, `cstack tracker comment` exits with 2, with the problem `--plan works only with --after-publish.` and its usage line, as its other usage errors do. Unit 1 builds this, with the case "cstack tracker comment --after-publish > refuses --plan without --after-publish as a usage error". (2026-12-09, an assumption not asked)
- A hand-off with `--after-publish` first runs every check of a plain comment, in the same order: the key, the body file, `--tracker`, a readable file, and a file inside the repository or a temporary folder, not empty and at most 65,536 bytes. (2026-12-09, the user, through the coordinator)
- With `--after-publish`, a text that does not hold `{pull-request}` is refused with exit code 1, and nothing is saved. The message on standard error is, word for word: `` cstack: the comment file <path> does not hold {pull-request}. Write {pull-request} where the link of the pull request goes, or post the comment now without --after-publish. `` Here `<path>` is the resolved path of the file, as in the other messages of the command. Unit 1 builds this, with the case "cstack tracker comment --after-publish > refuses a text without {pull-request}, and saves nothing". (2026-12-09, the user, through the coordinator)
- With `--after-publish`, the command finds the run like the other commands that take `--plan`, with `locatePlan()` of `cstack/src/plan/locate.ts`: `--plan` wins, then the current run of the worktree. A `PlanLocationError` prints its message after `cstack tracker comment: ` and exits with its own exit code. (2026-12-09, an assumption not asked)
- With `--after-publish`, the command still opens the tracker client with `openTracker("comment", …)`, as a plain comment does, but it posts nothing. When no client can post, it goes through `refuseWithoutClient()` and exits with 4, as a plain comment does, and saves nothing. The document guide then tells the agent to post the comment with its own connection. Unit 1 builds this, with the case "cstack tracker comment --after-publish > exits with 4 when no client can post, and saves nothing". (2026-12-09, the user, through the coordinator)
- The hand-off saves the key in its short form, such as `#12` for `12` or for the link of an issue of the origin project. It gets that form from `checkedTracker()` of `cstack/src/tracker/checked.ts`, around an adapter whose `addComment` only records the key that it receives and posts nothing. The tracker name is `--tracker`, or else the name that `resolveTrackerName()` of `cstack/src/tracker/open.ts` gives. Unit 1 builds this, with the case "cstack tracker comment --after-publish > saves the key of a bare number in its short form". (2026-12-09, the user, through the coordinator)
- A waiting comment is one file of the run folder: `<run folder>/comments/<key>.json`, where `<key>` is the short key without its `#`, such as `12.json` for `#12` and `ABC-12.json` for `ABC-12`. The file holds the JSON object `{ "key": "#12", "tracker": "github", "text": "<the text of the body file>", "time": "<ISO time of the hand-off>" }`. It is written with `writeFileAtomic()` of `cstack/src/run-state.ts`. `cstack` keeps the text itself, because the body file may be gone at the publish. The reader and the writer live in `cstack/src/publish/record.ts`, next to `publish.json`. Unit 1 builds the writer, with the case "cstack tracker comment --after-publish > saves the key, the tracker and the text in the run folder, and posts nothing". (2026-12-09, the user, through the coordinator)
- A run keeps at most one waiting comment for each ticket. A second hand-off for the same ticket replaces the file while `publish.json` does not record that comment as posted. Unit 1 builds this, with the case "cstack tracker comment --after-publish > replaces the text of a waiting comment that is not posted yet". (2026-12-09, the user, through the coordinator)
- A hand-off for a ticket whose waiting comment `publish.json` records as posted is refused with exit code 1, and the file stays as it was. The message on standard error is, word for word: `` cstack: the waiting comment on '<key>' was posted at <time>. Post a new comment without --after-publish. `` Here `<key>` is the short key and `<time>` is the `time` of the entry in `publish.json`. Unit 1 builds this, with the case "cstack tracker comment --after-publish > refuses a ticket whose waiting comment publish.json records as posted". (2026-12-09, the user, through the coordinator)
- After a successful hand-off, the command prints on standard output, word for word: `` Saved the text of <path> as a waiting comment on '<key>'. cstack publish posts it once the checks of the pull request are green. `` and exits with 0. Unit 1 builds this. (2026-12-09, an assumption not asked)
- `publish.json` gets an optional field `comments`, a list of `{ "key": "#12", "time": "<ISO time of the post>" }`, one entry for each waiting comment that `cstack publish` posted. The type is `PublishRecord` in `cstack/src/run-state.ts`. Unit 1 adds the field, because the hand-off reads it. (2026-12-09, the user, through the coordinator)
- `cstack publish` posts the waiting comments only when the verdict of the checks has exit code 0, which covers the outcomes `passed` and `none`. It posts them after it wrote `record.checks`, before it prints its final lines. It posts nothing on every other way out: a refusal before the push, failed tests, a failed push or forge call, exit code 6 and exit code 7. Unit 2 builds this, with the case "cstack publish posts the waiting comments > never posts a waiting comment when the checks failed, and names it". (2026-12-09, from the ticket)
- `cstack publish` posts the waiting comments in the order of their file names. It skips a comment whose key `publish.json` already records in `comments`. After each successful post, it adds the entry to `comments` and writes `publish.json` at once, so a crash after a post never posts that comment again. Unit 2 builds this, with the case "cstack publish posts the waiting comments > does not post a comment again that publish.json records as posted". (2026-12-09, from the ticket)
- For each post, `cstack publish` writes the text, with the link in place, into a new temporary folder of the system, posts it with `openTracker("comment", …)` and `addComment()`, as `cstack tracker comment` does, and removes the temporary folder afterwards. (2026-12-09, from the ticket)
- Every program that the post starts runs through `runProgram()` of `cstack/src/publish/program.ts`, with the `env` of the deps of `cstack publish`. A small adapter turns `runProgram()` into the async `Runner` type that the tracker clients take. Never use `createRunner()` of `cstack/src/orca/run.ts` for the post, because it runs programs with the environment of the process, and the tests would then reach the real `gh`. The WHY comment of `program.ts` already says that every git, gh, glab and ssh call of `cstack publish` goes through that one function. Unit 2 builds this. (2026-12-09, an assumption not asked)
- After each successful post, `cstack publish` prints on standard output, word for word: `` Posted the waiting comment on '<key>'. `` These lines come before its usual final lines. Unit 2 builds this. (2026-12-09, an assumption not asked)
- When the post of a waiting comment fails, `cstack publish` goes on with the other comments. It keeps each failed comment for the next `cstack publish`, and the pull request stays open. It then exits with 5. Its standard error holds, word for word: `` cstack publish: <verdict message> The pull request is open, but <n> waiting comment(s) could not be posted. The next cstack publish posts them. `` followed by one line `` - '<key>': <reason> `` for each failed comment, with control characters removed from the reason, then the usual summary lines of the pull request and the pushes. A missing client at that moment is a failed post too, and gives 5, never 4. The text of exit code 5 in `cstack/src/manifest.ts` does not change, because #176 rewrites that line. Unit 2 builds this, with the case "cstack publish posts the waiting comments > exits with 5 and names a comment whose post fails, and the next cstack publish posts it". (2026-12-09, the user, through the coordinator)
- A post that ended with an error waits for the next `cstack publish`, even when the tracker received it, as a 504 answer of GitHub once showed. `cstack` reads no comments of a ticket, so the ticket may rarely show such a comment twice. ADR-RLC-C names this risk. (2026-12-09, the user, through the coordinator)
- On exit codes 6 and 7, when at least one waiting comment is not posted, `cstack publish` adds one line to its standard error, after its usual summary lines. The line is, word for word: `` These waiting comments wait for green checks, and the next cstack publish posts them: '<key>', '<key>'. `` The keys come in the order of the file names. Unit 2 builds this, with the case "cstack publish posts the waiting comments > never posts a waiting comment when the checks failed, and names it". (2026-12-09, the user, through the coordinator)
- The code of the posts lives in a new file `cstack/src/publish/comments.ts`, so that `cstack/src/commands/publish.ts` changes only inside the block that follows `describeOutcome()`. That file carries a comment that starts with `// WHY: ADR-RLC-C`. (2026-12-09, from the coordinator)
- `cstack audit` prints one line for each waiting comment of the run folder, in the order of the file names. The line reads `publish: waiting comment on '<key>'`. Its verdict is `done` when `publish.json` records the key in `comments`, with the time of that entry and the evidence `run state`. Otherwise its verdict is `skipped`. The lines start with `publish: `, so the audit leaves them out while the publish phase is not over. They come after the step lines of the guides, and a skipped line makes the audit exit with 1. The code lives in a new file `cstack/src/audit/waiting-comments.ts`, and `cstack/src/commands/audit.ts` adds its lines to the list before the filter of the phases that are not over. Unit 3 builds this, with the cases "cstack audit, the waiting comments > shows a waiting comment as a done step of the publish phase when publish.json records its post" and "cstack audit, the waiting comments > shows a waiting comment that publish.json does not record as skipped, and exits with 1". (2026-12-09, the user, through the coordinator)
- The line that `cstack audit` prints for a waiting comment reads `publish: waiting comment on '<key>'`, as the review fix 63f915f made it. The two cases of unit 3 in `cstack/test/audit.test.ts` change with it, and unit 3 declares both with `- Changes test:` lines. The user accepted this change after the build. (2026-12-09, the user, through the coordinator)
- The hand-off call still proves the step `cstack tracker comment '<key>' --body-file <file> --tracker <name>` of the document phase, because the audit matches a call only on the flags that the step names. The audit matcher does not change. (2026-12-09, the user, through the coordinator)
- The document guide gets one sentence, word for word, at the end of its paragraph that starts with "You write in the tracker with `cstack tracker comment`": "When a comment needs the link of the pull request, write `{pull-request}` where the link goes and add `--after-publish` to its call, so that `cstack publish` posts it once the checks are green." The publish guide gets one sentence, word for word, at the end of the paragraph under "## Exit code 7": "Copy into it the line where `cstack publish` names the comments that still wait." No other sentence of a guide changes, and the blocks of mandatory steps stay as they are. Unit 4 writes both. (2026-12-09, the user, through the coordinator)
- `README.md` describes the flag `--after-publish`, the placeholder and the one-comment-per-ticket rule in the paragraph of the tracker commands, the posts and the exit code 5 in the paragraph of `cstack publish`, and the line of each waiting comment in the paragraph of `cstack audit`. Each addition is a few short sentences at the end of its paragraph, so that other tickets that change these paragraphs merge easily. Unit 5 writes it, with no test. (2026-12-09, from the ticket)
- No existing test case changes on purpose. A run with no waiting comment keeps every output of `cstack tracker comment`, `cstack publish` and `cstack audit` as it is today. (2026-12-09, an assumption not asked)
- The new cases of `cstack/test/publish.test.ts` and `cstack/test/audit.test.ts` go in a `describe` block of their own, at the end of the file, and add no import at the top of the file. A case writes a waiting comment as the JSON file of the run folder, with the functions that the test file already imports, such as `mkdirSync()`, `writeFileSync()` and, in `publish.test.ts`, `runFolder()`. The new cases of the hand-off go in a new file `cstack/test/tracker/comment-after-publish.test.ts`, with a fake `Runner` as in `cstack/test/tracker/comment-file-check.test.ts`, inside a real temporary git repository that holds a plan file. (2026-12-09, from the brief of the run)
- Pull request #204 of #176 is merged into `main` at commit `76b8cca`. It changes one import and the reading of the review markers in `cstack/src/commands/publish.ts`, the imports of `cstack/test/publish.test.ts`, and the text of exit code 5 in `cstack/src/manifest.ts`. When the update-branch phase brings `main` into this branch, keep both sides of any conflict in these files. (2026-12-09, from the coordinator)

## Architecture

The approach is locked by the ticket, the CTO review block and the answers of the question round, so no architecture choice remains. No new decision since the question round.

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

### Unit 1: Keep a waiting comment with cstack tracker comment --after-publish
- Files: `cstack/src/commands/tracker-comment.ts`, `cstack/src/publish/record.ts`, `cstack/src/run-state.ts`, `cstack/src/manifest.ts`, `cstack/test/tracker/comment-after-publish.test.ts`
- Test: `cstack/test/tracker/comment-after-publish.test.ts`: cstack tracker comment --after-publish > saves the key, the tracker and the text in the run folder, and posts nothing
- Test: `cstack/test/tracker/comment-after-publish.test.ts`: cstack tracker comment --after-publish > saves the key of a bare number in its short form
- Test: `cstack/test/tracker/comment-after-publish.test.ts`: cstack tracker comment --after-publish > refuses a text without {pull-request}, and saves nothing
- Test: `cstack/test/tracker/comment-after-publish.test.ts`: cstack tracker comment --after-publish > replaces the text of a waiting comment that is not posted yet
- Test: `cstack/test/tracker/comment-after-publish.test.ts`: cstack tracker comment --after-publish > refuses a ticket whose waiting comment publish.json records as posted
- Test: `cstack/test/tracker/comment-after-publish.test.ts`: cstack tracker comment --after-publish > exits with 4 when no client can post, and saves nothing
- Test: `cstack/test/tracker/comment-after-publish.test.ts`: cstack tracker comment --after-publish > refuses --plan without --after-publish as a usage error
- Negative criterion 1: cstack tracker comment --after-publish > saves the key, the tracker and the text in the run folder, and posts nothing
- Minimum code: In `cstack/src/run-state.ts`, add the optional field `comments?: { key: string; time: string }[]` to `PublishRecord`. In `cstack/src/publish/record.ts`, add the type `WaitingComment` (`key`, `tracker`, `text`, `time`) and `writeWaitingComment(folder, comment)`, which writes `<folder>/comments/<key without #>.json` with `writeFileAtomic()`. In `cstack/src/commands/tracker-comment.ts`, parse `--after-publish` (boolean) and `--plan` (string). Refuse `--plan` without `--after-publish` as a usage error, before any program runs. Keep every check of a plain comment in its order. With `--after-publish`: read the text and refuse it without `{pull-request}`; find the plan with `locatePlan()`; open the client with `openTracker("comment", …)`, and on `NoClientError` call `refuseWithoutClient()` as today; get the short key through `checkedTracker()` around an adapter that only records the key; refuse when `readPublishRecord()` of the run folder records that key in `comments`; save the comment; print the saved line. Update the manifest entry of `cstack tracker comment`: the usage line, the flags `--after-publish` and `--plan`, the tickets `[25, 26, 168]`, and a summary that says the comment can wait for `cstack publish`. The messages are word for word as `## Decisions` gives them.
- Refactor: None, unless the flow of `trackerComment()` reads better with the hand-off in a function of its own in the same file.
- Commit message: feat(cli): let cstack tracker comment keep a waiting comment for cstack publish
- Depends on: none

The test file runs the command inside a real temporary git repository that holds a plan file, because `locatePlan()` runs git itself. It passes `--plan` with the path of that plan file. The fake `Runner` answers `git rev-parse --show-toplevel` with the repository, `git config --get remote.origin.url` with `https://github.com/o/r.git`, and `gh auth status` with success, except in the case of exit code 4, where `gh auth status` fails. "Posts nothing" means that the fake `Runner` received no call whose arguments start with `issue`. The test reads the saved file directly from `<run folder>/comments/12.json`, with `runFolder()` of `cstack/src/run-state.ts`. The case of a posted comment writes `publish.json` itself, with a `comments` entry for `#12`.

### Unit 2: Post the waiting comments in cstack publish after green checks
- Files: `cstack/src/publish/comments.ts`, `cstack/src/publish/record.ts`, `cstack/src/publish/program.ts`, `cstack/src/commands/publish.ts`, `cstack/test/publish.test.ts`
- Test: `cstack/test/publish.test.ts`: cstack publish posts the waiting comments > posts a waiting comment once after green checks, with the link of the pull request in place of {pull-request}
- Test: `cstack/test/publish.test.ts`: cstack publish posts the waiting comments > does not post a comment again that publish.json records as posted
- Test: `cstack/test/publish.test.ts`: cstack publish posts the waiting comments > never posts a waiting comment when the checks failed, and names it
- Test: `cstack/test/publish.test.ts`: cstack publish posts the waiting comments > exits with 5 and names a comment whose post fails, and the next cstack publish posts it
- Negative criterion 2: cstack publish posts the waiting comments > does not post a comment again that publish.json records as posted
- Negative criterion 3: cstack publish posts the waiting comments > never posts a waiting comment when the checks failed, and names it
- Minimum code: In `cstack/src/publish/record.ts`, add `readWaitingComments(folder)`, which returns the comments of `<folder>/comments/` in the order of their file names, and an empty list when the folder does not exist. In `cstack/src/publish/program.ts`, add an adapter that turns `runProgram()` with a given `env` into the async `Runner` type. In the new file `cstack/src/publish/comments.ts`, write the function that posts every waiting comment that `publish.json` does not record yet, writes the record after each post, and returns the posted keys and the failures, and the function that gives the line of the comments that still wait. In `cstack/src/commands/publish.ts`, change only the block after `describeOutcome()`: on exit codes 6 and 7, add the line of the waiting comments after the summary; on exit code 0, post, print one line for each posted comment, then exit with 5 and the message of `## Decisions` when a post failed, or print the usual final lines and exit with 0. The messages are word for word as `## Decisions` gives them.
- Refactor: None.
- Commit message: feat(cli): post the waiting comments in cstack publish once the checks are green
- Depends on: 1

The new `describe` block goes at the end of `cstack/test/publish.test.ts` and adds no import at the top of the file. A case writes the waiting comment as `<run folder>/comments/12.json`, with `{ "key": "#12", "tracker": "github", "text": "The pull request is {pull-request}.", "time": "2026-11-19T12:00:00.000Z" }`, after `makePublishEnv()`. The scenario answers `gh pr create` with the link `https://github.com/o/r/pull/7` and `gh pr checks` with a passing or a failing check, as the block "cstack publish waits for the checks of the pushed commit on GitHub" does. It also answers `gh issue comment`, because the fake programs fail a call that has no answer. The post shows in `env.calls()` as a call of `gh` whose arguments start with `issue comment 12`, and its text shows in `env.bodies()`. The case of a failed post answers `gh issue comment` with a list: a failure first, then a success.
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "cstack publish input errors > gives 2 for --timeout 0", "cstack publish input errors > gives 2 for --poll abc", "cstack publish input errors > gives 2 for --poll 0", "cstack publish input errors > gives 2 for --grace -1", "cstack publish input errors > gives 2 for --timeout 1.5", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with rebase, names the file and leaves the branch as it was", "cstack publish brings the branch up to date and runs the tests > gives 8 on a conflict with merge, names the file and leaves the branch as it was".

### Unit 3: Show each waiting comment as a step of the publish phase in cstack audit
- Files: `cstack/src/audit/waiting-comments.ts`, `cstack/src/commands/audit.ts`, `cstack/test/audit.test.ts`
- Test: `cstack/test/audit.test.ts`: cstack audit, the waiting comments > shows a waiting comment as a done step of the publish phase when publish.json records its post
- Test: `cstack/test/audit.test.ts`: cstack audit, the waiting comments > shows a waiting comment that publish.json does not record as skipped, and exits with 1
- Changes test: `cstack/test/audit.test.ts`: cstack audit, the waiting comments > shows a waiting comment as a done step of the publish phase when publish.json records its post — the review fix 63f915f changed the printed line from `waiting comment #12 posted` to `waiting comment on '#12'`, which is how the plan words it.
- Changes test: `cstack/test/audit.test.ts`: cstack audit, the waiting comments > shows a waiting comment that publish.json does not record as skipped, and exits with 1 — the same change of wording.
- Minimum code: In the new file `cstack/src/audit/waiting-comments.ts`, write a function that reads the waiting comments with `readWaitingComments()` and `publish.json` of the run folder, and returns one `Line` of `cstack/src/audit/evaluate.ts` for each comment. In `cstack/src/commands/audit.ts`, add these lines after the step lines, in the list that the filter of the phases that are not over reads.
- Refactor: None.
- Commit message: feat(cli): show each waiting comment as a step of the publish phase in cstack audit
- Depends on: 1, 2

The new `describe` block goes at the end of `cstack/test/audit.test.ts`, before the block "namesForMessage" or after it, and adds no import at the top of the file. It uses `setup()` of that file, whose run has every phase over, and writes `comments/12.json` and `publish.json` into the run folder `join(common, "cstack", "runs", "audit")`, as the block "cstack audit: the check of the old tests" does. The done line ends with the local time that `localTime()` gives for the time of the entry, then `run state`.

### Unit 4: Tell the document and publish guides how a comment waits for the pull request link
- Files: `cstack/guides/resolve-issue/document.md`, `cstack/guides/resolve-issue/publish.md`
- No test: the two guide sentences are prose. The wording tests of the suite read the guides, and the plan checked both sentences with `cstack/scripts/check-wording.ts`.
- Minimum code: Add the two sentences of `## Decisions`, word for word, at the places that `## Decisions` names.
- Refactor: None.
- Commit message: feat(skill): tell the document and publish guides how a comment waits for the pull request link
- Depends on: 1, 2, 3

### Unit 5: Describe the waiting comments in the README
- Files: `README.md`
- No test: the README is prose.
- Minimum code: Add the README sentences that `## Decisions` describes, at the end of the paragraphs of the tracker commands, of `cstack publish` and of `cstack audit`. Follow the writing rules of the conventions file: one idea per sentence, short sentences.
- Refactor: None.
- Commit message: docs: describe the waiting comments of cstack tracker comment, cstack publish and cstack audit in the README
- Depends on: 4

## Documentation duties

- ADR-RLC-C: applies, written to `docs/decisions/ADR-RLC-C-where-a-comment-waits-for-the-pull-request.md`. It compares a line of the "Documentation" section, a file that a `cstack` command keeps in the run folder, and the notes of the executor, and it names the risk of a rare duplicate comment.
- Specification page: applies, written to `docs/projects/run-lessons-into-checks.md`. Section 9 links ADR-RLC-C and gives its status as created.
- Epic #160: applies, its body links ADR-RLC-C in its list of ADR candidates.
- Ticket comment on #168: applies.
- Dependent ticket comments: does not apply, because the ticket feeds no other ticket.
- README: applies, written by unit 5 to `README.md`.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: The exit code when a post fails
After green checks, `cstack publish` tries to post a waiting comment and the tracker refuses it. The pull request stays open and the comment waits for the next `cstack publish`. Which exit code does `cstack publish` return? The recommended answer is 5, "a tool that cstack ran failed", with a message that names the comment and says that the next `cstack publish` posts it. The skill already tells the executor to try a command that exits with 5 once more, and that second call posts the comment. When it fails again, the executor returns a failed report that names the comment. The text of exit code 5 in `cstack/src/manifest.ts` stays as it is, because #176 rewrites that line.
- For: the user
- Answer: Exit code 5. The message names the comment, and the next `cstack publish` posts it. The user, through the coordinator, on 2026-12-09.

### Question 2: The name of the flag and of the placeholder
Which name does the new flag of `cstack tracker comment` take, and which placeholder stands for the link of the pull request in the text? The recommended answer is the flag `--after-publish` and the placeholder `{pull-request}`, which follows the style of `{file}` and `{report}` in `testCommands`.
- For: the user
- Answer: The flag `--after-publish` and the placeholder `{pull-request}`. The user, through the coordinator, on 2026-12-09.

### Question 3: A comment that may show twice
Scope item 4 says that a comment that was posted is never posted twice. GitHub once answered a comment with a 504 error and still posted it. `cstack` cannot read the comments of a ticket today, so the next `cstack publish` posts such a comment again. Do you accept that rare duplicate? The recommended answer is yes: a post that ended with an error waits for the next `cstack publish`, and the ticket may then show it twice. The other option is to add a read of the comments of a ticket to each tracker client, which widens the ticket.
- For: the user
- Answer: Yes. The user accepts the rare duplicate, with no read of the comments of a ticket. The user, through the coordinator, on 2026-12-09.

### Question 4: A changed line of cstack audit
The review fix 63f915f changed the line that `cstack audit` prints for a waiting comment. It was `publish: waiting comment #12 posted: done ...` and is now `publish: waiting comment on '#12': done ...`, which is the wording of the plan. The version of unit 3 (commit dbf1a3c) of two test cases still expects the old line, so the check of the old tests refuses the push. These are the two cases, as the refusal prints them:
`cstack/test/audit.test.ts`: "cstack audit, the waiting comments > shows a waiting comment as a done step of the publish phase when publish.json records its post"
`cstack/test/audit.test.ts`: "cstack audit, the waiting comments > shows a waiting comment that publish.json does not record as skipped, and exits with 1"
Do you accept that these two cases change with the new wording? The recommended answer is yes.
- For: the user
- Answer: Yes. The user accepts that the two cases change with the new wording of the audit line. The user, through the coordinator, on 2026-12-09.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- Scope item 4 of the ticket says that a comment that was posted is never posted twice. It now reads: a comment that `cstack publish` recorded as posted is never posted again. A post that ended with an error, even one that the tracker received, waits for the next `cstack publish`, so the ticket may rarely show it twice. Blocking question: 3

## Review log

Impact notes. The new symbols (readWaitingComments, writeWaitingComment, waitingCommentLines, postWaitingComments, programRunner) are used only in cstack/src/publish/, cstack/src/audit/waiting-comments.ts and the commands publish, audit and tracker-comment. No outside dependent breaks. The usual companions of publish.ts and manifest.ts (publish.test.ts, manifest.test.ts, cli.test.ts, README.md) were checked: the full suite passes (2408 tests) and the types are clean.

Review phase. Four reviewers ran.
- Correctness: one bug. The audit line did not use the wording of the Decisions. Fixed in commit 63f915f, code and tests.
- Security: no finding. Three notes below the threshold: programRunner has no timeout (the other git and gh calls of publish have none either), a broken run file in tracker comment --after-publish exits with 1, a comment can repeat after a failed record write (accepted in the Decisions). Recorded as follow-ups.
- Conventions: the ADR-RLC-C file is missing. Declined here, because the Documentation duties give it to the document phase. The exit 5 text of the manifest and guide is declined, because a Decision leaves the manifest text alone while #176 rewrites it.
- Simplicity: four possible cuts (an exported key check in tracker/checked.ts, an env option on createRunner, a later read in tracker-comment.ts, reuse of printable). Recorded as follow-ups, because the first two need refactors outside the Files lines.

Independent review: one fix, commit 555284a (fix(cli): keep the output of cstack audit when publish.json is broken and a comment may wait). `cstack audit` crashed with exit code 1 on a broken `publish.json` even when no comment waited. It now reads the file only when a comment waits. The full suite passes (2410 tests) and the types are clean.
Judgment calls for the pull request body:
- The guide section "Exit codes 4 and 5" and the manifest text of exit 5 do not mention a failed comment post. The Decisions leave both alone on purpose because #176 rewrites that line. A follow-up should add the case.
- Exit code 7 prints the line that names the waiting comments, but only exit code 6 has a test for it.
- A broken comment file under `comments/` makes the audit exit with 1, where exit 3 might fit better.
- `readWaitingComments` and `writeWaitingComment` have no direct cases in `publish-record.test.ts`.


## Briefing

### What you should know about what was built

A run can now hand a ticket comment to `cstack tracker comment --after-publish`, with `{pull-request}` where the link goes. `cstack publish` posts it once the checks are green, records the post in `publish.json`, and exits with 5 and names the comment when a post fails. `cstack audit` shows one line for each waiting comment in the publish phase. It does what the ticket asked, with the softer reading of "never posted twice" that you accepted. I ran the 15 new test cases again and they pass. The full suite passed after the branch was brought up to date with `main`. You have nothing to do beyond the usual review and merge.

**What to watch.**

- When the checks still run at the timeout (exit code 7), the run ends with the pull request open, and the comment stays unposted. Nothing runs `cstack publish` again by itself. The final report names the comment, so run `cstack publish --plan <plan file>` once the checks are green, or post it by hand.
- This run used the installed `cstack` 0.5.0, so nobody has used the new flag in a real run yet. In the first run after the next release, check that the ticket comment holds the real link and that the audit line reads done.
- A tracker can save a comment and still answer with an error, as GitHub once did with a 504. The next `cstack publish` then posts it again. You accepted this rare duplicate.

**What changed since the plan.**

- The pull request of the ticket about review markers (#176) merged during the run. The plan left the text of exit code 5 alone because of it. That reason is gone, but the text in the manifest and in the publish guide still does not mention a failed comment post.
- The independent review found that `cstack audit` crashed on a broken `publish.json` even when no comment waited. It now reads that file only when a comment waits.

### Details

The build matches the approved plan. `keepWaiting()` in `cstack/src/commands/tracker-comment.ts` (lines 60 to 93) saves the comment after every check of a plain comment, then after the placeholder check, the client check and the run lookup. `cstack/src/commands/publish.ts` calls `postWaitingComments()` only after the verdict has exit code 0 (line 313), and adds `waitingLine()` to the error output of exits 6 and 7 (line 310). `cstack/src/audit/waiting-comments.ts` builds the lines, and `cstack/src/commands/audit.ts` adds them before the filter of the phases that are not over (line 158). I reran the cases whose names hold "waiting" or "after-publish" in `cstack/test/tracker/comment-after-publish.test.ts`, `cstack/test/publish.test.ts` and `cstack/test/audit.test.ts`: 15 passed. The hand-off log records 2438 passing tests and clean types after the rebase onto `76b8cca`.

The earlier questions were resolved as decided. Blocking question 1 (the exit code of a failed post) is built as exit 5, with the message of `## Decisions` (`cstack/src/commands/publish.ts`, lines 315 to 320). A missing client at that moment is caught in the loop of `cstack/src/publish/comments.ts` (line 37), so it gives 5 and never 4. Blocking question 2 (the names) is built as `--after-publish` and `{pull-request}`, in the usage line of `cstack/src/manifest.ts` (line 281). Blocking question 3 (the rare duplicate) is recorded in ADR-RLC-C and in the WHY comment at the top of `cstack/src/publish/comments.ts`. The points accepted without discussion at the question round are all in the code: the hand-off opens the client and exits with 4 when none can post, a text without the placeholder is refused, and exits 6 and 7 name the comments that still wait. The two guide sentences are in `cstack/guides/resolve-issue/document.md` (line 14) and `cstack/guides/resolve-issue/publish.md` (line 35).

Exit code 7 leaves the comment unposted. The publish guide ends the run with the pull request open when the checks still run at the timeout (`cstack/guides/resolve-issue/publish.md`, line 35). The ticket forbids a post before green checks, so the comment stays in the run folder. Only a later `cstack publish` posts it, and nothing schedules one. The continuous integration of this repository sometimes waits a long time for a macOS machine, so this case is real here. The report copies the line that names the comment, and `cstack audit` shows the comment as skipped and exits with 1 until it is posted. Nothing more is needed in this ticket. If it happens often, a later ticket could let the coordinator rerun `cstack publish` when the checks turn green.

No real run has used the flag yet. The run of this ticket used the installed `cstack` 0.5.0, which does not know `--after-publish`, and its own ticket comment needed no link. The tests use fake `gh` programs (`cstack/test/helpers/publish-env.ts`), so the real `gh issue comment` call through `programRunner()` (`cstack/src/publish/program.ts`, line 37) has only been proved by the plain comment path, which uses the same client. The first run after the release is the real check. The things to look at there are the link in the posted comment, the `comments` entry of `publish.json`, and the done line of the audit.

The rare duplicate is the accepted trade-off of blocking question 3. It can now happen in two ways: the tracker saves the comment and answers with an error, or `writePublishRecord()` fails right after a successful post (`cstack/src/publish/comments.ts`, lines 37 to 39). Both are rare, and both lead to one extra comment, never a lost one.

The text of exit code 5 is now out of date. The plan kept it unchanged because pull request #204 of #176 was rewriting the same line. That pull request merged at `76b8cca` during this run. The manifest still reads "A tool that cstack ran failed, such as a push or a forge call, or an old test could not run" (`cstack/src/manifest.ts`, line 244). The publish guide still reads "Exit code `5` means that a push or a forge call failed" (`cstack/guides/resolve-issue/publish.md`, line 53). A tracker post is a tool that `cstack` ran, so the manifest text is not wrong, only incomplete. The guide text leads to a failed report after one retry, which is what blocking question 1 decided. Changing it now would be an unplanned unit, and the guide limit of two sentences for this story (decision 6 of the epic) is already used. ADR-RLC-C already names this as a follow-up.

New question, non-blocking, for the user: "Pull request #204, which reworked the review markers (#176), is now merged. Should a follow-up ticket add to the text of exit code 5 of `cstack publish`, in `cstack/src/manifest.ts` and in the section 'Exit codes 4 and 5' of the publish guide, that a failed post of a waiting comment also gives exit code 5?" I recommend yes, as a small follow-up ticket. If nobody answers, the texts stay incomplete, and the error message of `cstack publish` still explains the case.

The independent review found one bug in the audit. Before commit `555284a` (`0a08fa2` before the rebase), the audit read `publish.json` for the waiting comments on every run, so a broken file crashed it even with no comment. `postedComments()` in `cstack/src/audit/waiting-comments.ts` (lines 6 to 15) now runs only when `readWaitingComments()` finds a comment, and turns a `RunStateError` into "no posts". A broken file under `comments/` still makes `readWaitingComments()` throw (`cstack/src/publish/record.ts`, line 54). In `cstack publish`, that call sits outside the loop's `try` (`cstack/src/publish/comments.ts`, line 30), so `failWith()` returns exit 3 after the pull request is open. Only a person editing `.git/cstack` by hand can break such a file, because the hook refuses agents and `cstack` writes through `writeFileAtomic()`. I leave it as it is.

Two smaller points stay as follow-ups of the review log. `programRunner()` has no time limit, like every other `gh` call of `cstack publish`. A text close to 65,536 bytes can grow past the tracker's limit when the link replaces `{pull-request}`, and each `cstack publish` then fails with 5 on that comment. Both are rare and visible.

The key becomes a file name only after `checkedTracker()` accepted it, and `isValidKey()` allows only the key forms of each tracker (`cstack/src/tracker/keys.ts`, line 13). So a key cannot hold a path separator or `..`.

I checked security and authorization, data model lock-in, scale and performance, failure modes and rollback, user-facing edge cases, operations and cost, reversibility and hidden coupling. I found nothing beyond the points above in scale, operations and cost, and data model lock-in: `publish.json` gains an optional field that its other readers ignore.

## Non-blocking questions

For the user: Pull request #204, which reworked the review markers (#176), is now merged. Should a follow-up ticket add to the text of exit code 5 of `cstack publish`, in `cstack/src/manifest.ts` and in the section "Exit codes 4 and 5" of the publish guide, that a failed post of a waiting comment also gives exit code 5? The recommendation is yes, as a small follow-up ticket.
- Answer: yes, a small follow-up ticket, with the option "Oui, un petit ticket de suite (recommandé)". (2026-12-09, the user, through the coordinator)

## Pull request

Title: feat(cli): post waiting comments with the pull request link in cstack publish

````markdown
## What this does

A run can now keep a ticket comment that needs the link of its pull request, and `cstack publish` posts it once the pull request exists and its checks are green.

The run hands the comment to `cstack tracker comment '<key>' --after-publish --body-file <file> --plan <plan file>`. That saves the text in the run folder and posts nothing. The text can hold `{pull-request}`, which `cstack publish` replaces with the link. A ticket has at most one waiting comment.

`cstack publish` records each post in `publish.json`, so a recorded comment is never posted again. When the checks fail it posts nothing and names the waiting comments. When a post fails it keeps posting the others, leaves the failed one for the next run, and exits with 5. `cstack audit` shows one line for each waiting comment, as done or skipped.

## Key decisions

- The comment waits in a file of the run folder, not in the plan file or in the notes of the executor. ADR-RLC-C records the options and the reason.
- A tracker can answer with an error after it saved a comment, so a comment can rarely show twice. We accepted this, because `cstack` does not read the comments of a ticket.
- The posting code lives in the new file `cstack/src/publish/comments.ts`, so `cstack/src/commands/publish.ts` changes only after `describeOutcome()`.

## Files touched

`cstack/src/commands/tracker-comment.ts`, `cstack/src/commands/publish.ts`, `cstack/src/commands/audit.ts`, `cstack/src/manifest.ts`, `cstack/src/run-state.ts`, `cstack/src/publish/` (new `comments.ts`, plus `record.ts` and `program.ts`), `cstack/src/audit/waiting-comments.ts`, the document and publish guides, `README.md`, `docs/decisions/ADR-RLC-C-where-a-comment-waits-for-the-pull-request.md` and the specification page. New cases are in `cstack/test/tracker/comment-after-publish.test.ts`, `cstack/test/publish.test.ts` and `cstack/test/audit.test.ts`.

## Review

The independent review found one bug and fixed it: `cstack audit` crashed on a broken `publish.json` even when no comment waited. Judgment calls it left open:

- The text of exit code 5 in the manifest and in the publish guide does not yet say that a failed comment post also gives 5.
- Exit code 7 prints the line that names the waiting comments, but only exit code 6 has a test for it.
- A broken comment file under `comments/` makes the audit exit with 1, where exit 3 might fit better.
- `readWaitingComments` and `writeWaitingComment` have no direct cases in `publish-record.test.ts`.

Follow-ups from the review: `programRunner` has no timeout, and `keepWaiting` could reuse a key check exported from `tracker/checked.ts`.

The plan file is `docs/plans/2026-12-09-168-post-the-comments-that-need-the-pull-request-link-in-the-publish-phase.md`.

## Open questions, not needed for this pull request

This pull request can be merged without an answer to these.

- For the user: Pull request #204, which reworked the review markers (#176), is now merged. Should a follow-up ticket add to the text of exit code 5 of `cstack publish`, in `cstack/src/manifest.ts` and in the section "Exit codes 4 and 5" of the publish guide, that a failed post of a waiting comment also gives exit code 5? The recommendation is yes, as a small follow-up ticket.

Fixes #168
````

## Documentation

- Ticket comment on #168, posted with `cstack tracker comment`: https://github.com/gambitl/claude-code-stack/issues/168
- Dependent ticket comments: none, because the ticket feeds no other ticket.
- Decision record: `docs/decisions/ADR-RLC-C-where-a-comment-waits-for-the-pull-request.md`, with the `WHY: ADR-RLC-C` comment in `cstack/src/publish/comments.ts`.
- Specification page: section 9 of `docs/projects/run-lessons-into-checks.md` now links ADR-RLC-C and says "created".
- Epic #160: its list of ADR candidates now says that ADR-RLC-C is created: https://github.com/gambitl/claude-code-stack/issues/160
- README: `README.md`, written by unit 5.

## Executor notes

- Foreground `sleep` was refused ("Blocked: sleep 150"), so waiting for implementers and reviewers needed polling loops. Background sleeps finished at once and only produced notifications.
- The report of a running sub-agent reached me only as a message during a tool call, so I read the plan status and the git log to see when a unit was done.
- The unit 2 implementer started `cstack unit break` twice by mistake, and the runs overlapped. The saved result was the second one, and the files were left right.
- The independent review ran for a long time because its full test run competed with other worktrees on the machine.
- The review log named the two review fixes by the hashes they had before the rebase onto main. The update of the branch after the pull request opened replaced them with 63f915f and 555284a. The check that #206 added to `cstack publish` refuses a plan whose review log names a commit that is gone.

## Hand-off log

<one entry per executor run, dated: what the run did and which report it returned. The user's answers go in "Decisions", not here.>

- 2026-12-09: executor run started the build. Moved ticket #168 to "in progress" with cstack tracker move.
- 2026-12-09: update-branch. Rebased onto main (76b8cca, #204 of #176). One conflict, in the `cstack publish` paragraph of README.md. Kept both sides: the `cstack marker fix` line and the new publish text of #176, plus the waiting-comment sentences of this ticket. Typecheck and full suite pass (2438 tests).
- 2026-12-09: review, independent review, document, briefing and after-build questions done. Ticket comment posted, ADR-RLC-C written, epic #160 body updated. Returned a done report.
- 2026-12-09: update of the branch after the pull request opened. `main` moved to d6bf304 with #205 (#197) and #206 (#165), and pull request #207 conflicted. The branch was already on origin, and `cstack publish` never forces a push, so the update merged `origin/main` into the branch instead of a rebase (commit 4c5d723). The only conflict was in README.md. Both sides added sentences to the paragraphs about `cstack audit`, `cstack next` and `cstack publish`, and the merge keeps all of them. The review log now gives the hashes of the two review fixes after the rebase, because the check of #206 refuses a hash that is gone. Typecheck and full suite pass (2467 tests).

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

1. **When a post fails after green checks, `cstack publish` exits with 5.** The message names the comment. A command that exits with 5 is already tried once more, so most failures heal on their own. I leave the manifest text of exit code 5 alone, because the open pull request of the ticket about review markers (#176) rewrites that exact line. I recommend 5, because exit 0 would report the work as finished with a comment that nobody posts.
2. **The flag is `--after-publish` and the placeholder is `{pull-request}`.** The flag becomes part of the public command line of `cstack`, so a rename later breaks every guide and every installed skill that uses it. I agree with both names.
3. **We accept that a comment can appear twice after an error answer.** The ticket says that a posted comment is never posted twice. GitHub once answered a comment with a 504 error and posted it anyway. In that case the retry of exit 5 posts it again. `cstack` cannot read the comments of a ticket today. I recommend accepting it, because a duplicate comment is harmless and rare.

**I will do this unless you say no.**

- With `--after-publish`, `cstack tracker comment` still opens the tracker client as it does today, and exits with 4 when no client can post. Jira and Linear go through Orca only, so without this a missing client shows only after the push. With it, the existing sentence of the document guide still applies: on exit code 4, post with your own connection.
- With `--after-publish`, it refuses a text without `{pull-request}`, because the only reason to wait is the link.
- On exit code 7, the checks still run at the timeout, and the work ends with the pull request open. Nothing would ever post the comments. So `cstack publish` names the comments that still wait, and the one sentence of the publish guide asks the final report to repeat that line.
- The other draft points stay as written. Each ticket has at most one waiting comment, the comment file is checked when it is saved, the audit shows one line for each comment, and nothing is posted when the checks are not green.

**I checked it myself.**

- The audit matches a call only on the flags that the step names, so a call with `--after-publish` still proves the comment step of the document phase.

**Good to know.**

- The runner of the tracker commands passes no environment to `gh`. So the post in `cstack publish` needs a runner that passes its own environment, or the tests reach the real `gh`.

#### Details

The exit code of a failed post (blocking, needs the user, since it fixes the visible behaviour of a public command). I keep the draft recommendation of 5. The skill tells the executor to try once more on 5 (`cstack/skills/resolve-issue/SKILL.md`, line 32), and the publish guide turns a second 5 into a failed report (`cstack/guides/resolve-issue/publish.md`, line 53). The retry reruns the whole of `cstack publish`, including the check of the old tests, but it pushes nothing new and finds the open pull request, so its only new effect is the post. Exit 0 with a warning was rejected because the published report would hide the unposted comment, and the guide limit of two sentences leaves no room to tell the executor to look for that warning. A new exit code was rejected for the same reason. The manifest text of exit 5 (`cstack/src/manifest.ts`, line 231) must not change in this ticket, because pull request #204 of #176 rewrites it. The failure message of `cstack publish` carries the explanation instead. A missing client at publish time, for example Orca that cannot reach Jira, should also return 5 and not 4, because the publish guide reads 4 as "the forge client is missing", which would be false once the pull request is open. If nobody decides, the plan uses 5.

The names of the flag and of the placeholder (blocking, needs the user). The flag goes into the usage line of `cstack tracker comment` (`cstack/src/manifest.ts`, line 267 onwards), into the scan of command mentions of `cstack/test/manifest.test.ts`, and into the document guide. A rename after the release touches the shipped skills and every installed copy, so it is close to irreversible. I agree with `--after-publish` and `{pull-request}`. The placeholder is generic enough for a GitLab merge request too. If nobody decides, the plan uses these names.

The rare duplicate comment (blocking, needs the user, because it softens scope item 4 of the ticket: "A comment that was posted is never posted twice"). The draft placed it among the points I would do unless told no. I moved it up because it changes a sentence that the ticket fixes. The acceptance tests read the sentence as "a comment that `cstack publish` recorded as posted is never posted again", and the plan meets that reading. The stricter reading would need `cstack` to read the comments of the ticket before a retry, with `gh issue view --json comments` or `glab issue view --comments`, and to record an attempted post in `publish.json`. No tracker client of `cstack` reads comments today, because the `Tracker` interface has no such method (`cstack/src/tracker/types.ts`, line 26), and Jira and Linear would need it through Orca as well. I recommend accepting the duplicate and naming the risk in ADR-RLC-C. If nobody decides, the plan accepts it.

The hand-off checks that a client can post (non-blocking). The draft says the hand-off "needs no logged-in client". I disagree. Jira and Linear go through Orca only (`cstack/src/tracker/open.ts`, line 94), and a tracker that differs from the forge is common for the users of the skill. If the hand-off succeeds without a client, the failure shows in `cstack publish`, after the push, where the guide only allows a failed report. If the hand-off calls `openTracker("comment", …)` and `refuseWithoutClient()` as the plain post does (`cstack/src/commands/tracker-comment.ts`, lines 77 to 85), it exits with 4 at once. The existing sentence of the document guide then applies (`cstack/guides/resolve-issue/document.md`, line 22), and the agent posts with its own connection, without the link. That costs no guide sentence. Opening the client runs `gh auth status` or an Orca probe, but no comment, so the acceptance case "nothing reaches the tracker" still holds if the test checks that no `issue comment` call happened. If nobody objects, the plan does this.

A text without the placeholder (non-blocking). A waiting comment exists only to carry the link. A text without `{pull-request}` is almost always a forgotten placeholder, and the link would then never appear. The hand-off refuses it with exit 1 and a message that names the placeholder. The alternative, a warning, was rejected because nobody reads a warning in the middle of a phase. If nobody objects, the plan does this.

Exit code 7 (non-blocking). On exit 7, the checks still run at the timeout, and the publish guide ends the run with a published report (`cstack/guides/resolve-issue/publish.md`, line 35). The ticket forbids a post before green checks (negative criterion 3), so the comments stay waiting, and no later `cstack publish` runs unless the coordinator asks for a branch update. The continuous integration of this repository sometimes never gets a macOS machine, so this case is real here. `cstack publish` prints, on exits 6 and 7, one line that names each waiting comment and says that the next `cstack publish` posts it. The second guide sentence, in `publish.md`, asks the report to repeat that line. The document guide keeps the first sentence, which names the flag and the placeholder. The audit line of each comment stays skipped until the post, so `cstack audit` also shows it. If nobody objects, the plan does this.

The other draft points (non-blocking). One waiting comment for each ticket, the checks of the comment file at the hand-off, the saved key and tracker name, the audit line for each comment and nothing posted on exit 6 or 7 all stay as drafted. The audit line must start with `publish: `, so that `belongsTo()` hides it while the publish phase is not over (`cstack/src/commands/audit.ts`, line 156). The precedent is `oldTestLines()` in `cstack/src/audit/old-tests.ts`, line 16. Unlike those lines, it carries a verdict, so a skipped line makes the audit exit with 1 (`cstack/src/commands/audit.ts`, line 178).

The audit match (tested by reading the source). `matchesStep()` loops only over the flags of the step (`cstack/src/audit/match.ts`, line 80), so `cstack tracker comment '<key>' --body-file <file> --tracker <name> --after-publish --plan <file>` still proves the step of the document guide (`cstack/guides/resolve-issue/document.md`, line 2). The draft's answer holds.

The runner of the post. `createRunner()` passes only the working folder to `execFile`, never an environment (`cstack/src/orca/run.ts`, line 34), and `PublishDeps` holds `cwd`, `env`, `sleep` and `now`, but no runner (`cstack/src/commands/publish.ts`, line 41). The tracker clients need an async `Runner`. So the post needs a runner that passes `deps.env`, or the fake `gh` of `makePublishEnv()` is never reached and the tests call the real `gh`, which the brief forbids. The cleanest way is an optional `env` argument for `createRunner()`, which keeps every other caller as it is.

A smaller trap, not worth a decision. The hand-off checks the text against 65,536 bytes, but each `{pull-request}` grows by the length of the link at the post. A text close to the limit can then fail after the push. The post failure path of exit 5 covers it, and the message should name the size.

I checked security and authorization, data model lock-in, scale, failure modes, user-facing edge cases, operations and cost, reversibility and hidden coupling. I found nothing beyond the points above in security, scale, and operations and cost. `publish.json` gains a field, and its other readers, `cstack/src/report/reports.ts` (line 45) and `cstack/src/audit/old-tests.ts` (line 10), parse it without a schema check, so they ignore the new field.

### Open questions and answers

**Blocking question 1** (the exit code when a post fails). Recommended answer: exit code 5, with a message that names the comment, and the comment waits for the next `cstack publish`. The two other options are exit code 0 with a warning, which ends the run as published and leaves the comment unposted until someone runs `cstack publish` again, and a new exit code, which costs a guide sentence that the limit of two sentences does not leave.

**Blocking question 2** (the name of the flag and of the placeholder). Recommended answer: `--after-publish` and `{pull-request}`. The flag is part of the interface of `cstack`, so it is hard to rename later.

**One waiting comment for each ticket** (non-blocking, "I will do this unless you say no"). A run keeps at most one waiting comment for each ticket. A second hand-off for the same ticket replaces the text while the comment still waits, so a run can fix a mistake. It is refused once that comment is posted. Each comment is its own file in the run folder, named after its ticket, so two hand-offs for two tickets never overwrite each other.

**The hand-off checks what it can before the push** (non-blocking, "I will do this unless you say no"). The hand-off checks the comment file as today: inside the repository or a temporary folder, not empty, at most 65,536 bytes. It saves the text itself, because the temporary file may be gone at the publish. It checks the key and saves its short form, such as `#12`, and it saves the tracker name. So a wrong key fails at the hand-off, not after the push. It posts nothing and needs no logged-in client. It finds the run like the other commands, from `--plan <file>` or from the current run of the worktree.

**The audit** (non-blocking, "I will do this unless you say no"). I checked it: the audit matches a call on the flags that the step names only, so the hand-off call still proves the step `cstack tracker comment` of the document phase. The audit adds one line for each waiting comment in the publish phase. The line is done when `publish.json` records the post, with the evidence `run state`, and skipped otherwise. A skipped line makes the audit exit with 1, so a comment that never left shows.

**When the checks are not green** (non-blocking, "I will do this unless you say no"). On exit codes 6 and 7, `cstack publish` posts nothing and says how many comments still wait. A later `cstack publish` posts them once the checks are green.

**A post that the tracker received but answered with an error** (became Blocking question 3 after the advisor pointed out that it weakens scope item 4). Recommended answer: accept the rare duplicate, and add no read of the comments of a ticket.

**The answers of the round.** The user answered the eight questions of the round through the coordinator, on 2026-12-09, each time with the recommended option. Blocking question 1: exit code 5. Blocking question 2: `--after-publish` and `{pull-request}`. Blocking question 3: the rare duplicate is accepted. The user also accepted the four points of the advisor under "I will do this unless you say no": the hand-off opens the tracker client and exits with 4 when none can post; `--after-publish` refuses a text without `{pull-request}`; on exit codes 6 and 7, `cstack publish` names the comments that still wait, and the one sentence of the publish guide asks the final report to repeat that line; the other draft points stay as written. The user accepted the three negative criteria and the check of the audit match.

**The approval gate.** The user approved the plan with its five units and no change of an existing test, through the coordinator, on 2026-12-09.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
