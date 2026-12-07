# Plan: #161 — C1-1: Make cstack audit read only the session folders of the run

Format: cstack-plan/2
Written by: cstack 0.4.1
Date: 2026-12-07
Ticket: https://github.com/gambitl/claude-code-stack/issues/161
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/run-lessons-into-checks.md`), ADRs in `docs/decisions/`
Branch: gambitl/audit-session-folders
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-07T07:30:50+01:00
Ready for review at: 2026-12-07T07:59:46+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** When `cstack` audits or measures a run, it should open only the conversation files of that run, never those of other projects on the same computer.

- **What the title means**: Claude Code saves each conversation as a file, in one folder per project, under `~/.claude/projects/`. This ticket calls these files session files. `cstack audit` checks which steps a run did, and `cstack measure` counts what a run cost. Both read the session files of the run.
- **Why we are doing it**: Today both commands open the session files of every project on the computer, and then keep the ones that belong to the run. Those files can hold private text from other projects. The runs of #91 and #118 had to copy their own session folder into a temporary folder to avoid it.
- **For the user**: The audit and the measure of a run read only the files of that run, with no workaround. The retrospective of #140 can then run its audit safely.

**Goal.** This ticket makes the search for session files open only the project folders that belong to the run.

### Where things are today (read first)

* **The search**: `cstack/src/measure/sessions.ts` → `findRunFiles()` (lines 69 to 131). It builds `<home>/.claude/projects` (line 78). It reads the list of every folder there (lines 95 to 99), and then every `.jsonl` file of each folder to collect its working folders and its times (lines 100 to 116). It keeps a session when one of its working folders belongs to the run (`counts` and `inside`, lines 86 to 93). It then adds the helper transcripts from `<session>/subagents/` (lines 123 to 126).
* **The paths of the run**: `listed` holds the worktrees that `git worktree list` gives, and `planned` holds the paths of the `- Worktree:` lines of the plan. A worktree counts when it is the root of the run or a planned path (line 90). `resolveLoose()` resolves a path, even a removed one, through its parent (line 85).
* **The callers**: `cstack audit` calls `findRunFiles()` in `cstack/src/commands/audit.ts` (lines 110 to 117), with `--home` or the home folder of the user. When no main session is found, it exits with 3 and prints "no session file of this run was found." (line 118). `measureSessions()` calls it for `cstack measure` (`sessions.ts`, line 141).
* **The tests**: `cstack/test/measure.test.ts`, `cstack/test/measure-worktrees.test.ts` and `cstack/test/audit.test.ts` build session files under a fake home folder. They name the project folder freely, for example `-some-folder` (`measure.test.ts`, line 159). Once the search finds folders by name, these tests must use the name that Claude Code would give.
* **The README**: `README.md`, section "Measure a run" (line 126), says how the command finds the sessions. The audit paragraph (line 68) names `--home`.
* **The specification**: US-2 in `docs/projects/run-lessons-into-checks.md`, success measure 2, and open question 1 of its section 9.

### Scope

1. Find out how Claude Code names the project folder of a working folder. Check the rule on real folders of your machine before you rely on it. Write the rule in a `WHY:` comment, with a sample path such as `/home/user/repo`. Never copy a real folder name of your machine into the repository.
2. In `findRunFiles()`, compute the folder name of each path that counts for the run. These are the root of the run, the planned paths, and the resolved form of each, because on macOS `/var` is a link to `/private/var`.
3. Under `<home>/.claude/projects`, open only a folder whose name is one of these names, or starts with one of them followed by `-`. The second form finds a session that started in a subfolder of the worktree. Never open a file in any other folder.
4. Keep the time window, the check of the working folders of each session, and the search for helper transcripts as they are.
5. Keep the message of `cstack audit` when no session is found. Add to it the folder names that the search looked for, so that a change of the naming rule of Claude Code shows at once.
6. Update the tests that build fake project folders, so that each folder has the name that the rule gives to its working folder.
7. Update the paragraph of "Measure a run" in `README.md`. Say that the command opens only the project folders of the run, and say the limit of the CTO review below.

### Acceptance (TDD)

* `cstack/test/measure.test.ts`: write first a case with two project folders under the fake home folder. One has the name of the worktree of the run, and the other has the name of an unrelated path. Spy on the reads, or make the unrelated file unreadable. Check that only the first folder is opened. See it fail, then pass.
* The same file: a session that started in a subfolder of the worktree is still found.
* The same file: the resolved form of a path finds the folder of a session that Claude Code saved under the other form.
* `cstack/test/measure-worktrees.test.ts` and `cstack/test/audit.test.ts` pass with folders named by the rule. They find the same main sessions and helper transcripts as before.
* `cstack/test/audit.test.ts`: when no folder matches, the audit exits with 3, and its message names the folder names it looked for.
* Negative: a session file in a project folder whose name neither equals nor starts with the name of a path of the run is never opened, even when the working folder of that session is inside the run.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: M** · Blocked by: none · Feeds: none

---

### CTO review — which project folders the search opens (2026-12-05)

1. The search opens a folder whose name equals the name of a path of the run, or starts with it followed by `-`. The naming rule writes `/` and `-` the same way, so a sibling path such as `repo-old` next to `repo` also matches. Its session files are opened, and the check of the working folders then drops them, as today. This limit is accepted, because the old search opened every folder of the machine. The README says it.
2. A session that started outside every path of the run, and then moved into it, is no longer found. The runs of `resolve-issue` start their sessions in the worktree of the run, so the audit and the measure do not lose a real session.
3. There is no fallback that reads every folder when nothing matches. Such a fallback would bring back the problem that this ticket fixes. The audit fails loudly instead, with the names it looked for.


### Decisions already taken upstream

The parent project is epic [#160](https://github.com/gambitl/claude-code-stack/issues/160), with the specification page `docs/projects/run-lessons-into-checks.md`. Its section 9 holds this decisions block:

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

The same section keeps this open question for this ticket, with its default:

1. How does the audit find the project folders of a run (US-2)? By default, it computes the folder name that Claude Code gives to each worktree of the run and to each path of the plan. It tries both the path and its resolved form, because on macOS `/var` is a link to `/private/var`. The ticket checks the naming rule of Claude Code on real folders before it relies on it.

Section 9 also names three ADR candidates, ADR-RLC-A, ADR-RLC-B and ADR-RLC-C. None of them exists yet, because #169, #166 and #168 create them. None of them concerns this ticket.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. Negative: a session file in a project folder whose name neither equals nor starts with the name of a path of the run is never opened, even when the working folder of that session is inside the run.

## Dependencies

clear

## Code mapping

**Entry point.** `cstack/src/measure/sessions.ts`, `findRunFiles()`, lines 69 to 131. Line 78 builds `<home>/.claude/projects`. Lines 95 to 99 list every folder there, and lines 99 to 129 read every `.jsonl` file of every folder. `counts()` and `inside()` (lines 86 to 93) decide whether a working folder belongs to the run. `resolveLoose()` (lines 26 to 34) resolves a path through its nearest parent that exists. `listDir()` (lines 57 to 64) treats a missing folder as empty and counts any other failure as an unreadable file. Lines 124 to 127 add the helper transcripts from `<session>/subagents/`.

**Callers.** `cstack/src/commands/audit.ts` lines 108 to 122 call `worktreeFolders()`, then `findRunFiles()` with `--home` or `homedir()`. Line 122 exits with 3 and "no session file of this run was found." when no main session is found. The `fail()` helper (lines 27 to 30) prefixes every sentence with `cstack audit: `. `measureSessions()` (`sessions.ts` line 141) is the second caller, and `cstack/src/commands/measure.ts` line 54 calls it. The measure keeps its own sentence, "cstack measure: no main session of this run was found.", with exit code 1. The ticket does not change it.

**The paths of the run.** `moments.root` is the resolved path of `git rev-parse --show-toplevel` (`cstack/src/measure/moments.ts` line 78). `worktreeFolders()` (`moments.ts` lines 138 to 141) gives `listed`, from `git worktree list --porcelain`, and `planned`, from the `- Worktree:` lines with `~/` expanded by the real home folder, never by `--home`. Only the root and the planned paths count for the run (`sessions.ts` line 90). A listed worktree that is neither of them never counts.

**The naming rule of Claude Code.** The installed program, version 2.1.337, holds the rule in its bundle. It replaces every character other than `a` to `z`, `A` to `Z` and `0` to `9` with `-`. When the result is longer than 200 characters, it keeps the first 200 characters, then adds `-` and a base-36 hash of the path. The 312 project folders of this machine agree with it. Their names hold only letters, digits and `-`. A hidden folder such as `/.x` gives `--x`. The longest name has 170 characters, so no folder of this machine shows the cut. Sessions started under `/tmp` or `/var/folders` are stored under names that start with `-private-tmp-` and `-private-var-`, so Claude Code names the folder after the resolved path. The bundle also holds an override that names the folder another way in some modes. This run did not find out which modes. Because the cut keeps the first 200 characters and adds `-`, a name computed and cut at 200 characters still finds a long folder with the prefix form `<name>-`, without copying the hash.

**Tests that build project folders.** Every one of them must give its folder the name that the rule gives to its working folder.
- `cstack/test/measure.test.ts`: `session()` (line 159) and `oneSession()` (line 254) write into `-some-folder`. The helper-folder case writes into the same folder (line 203). `copyScenario()` (lines 75 to 89) copies the fixtures `cstack/test/fixtures/measure/basic/`, `traps/` and `private/`, whose project folder is a fixed `-repo`. It replaces `{{REPO}}` inside files, never in folder names.
- `cstack/test/measure-worktrees.test.ts`: `copyWithPaths()` (lines 40 to 52) replaces `{{KEY}}` inside files only. The fixtures in `cstack/test/fixtures/measure/worktrees/.claude/projects/` use the fixed folders `-repo`, `-child`, `-other` and `-sibling`. The nested-worktree case writes into `-nested` (line 118).
- `cstack/test/audit.test.ts`: `setup()` writes into the folder `p` (line 202), and so does the unreadable-file case (line 418). The case "refuses a run with no session file" (lines 455 to 461) expects the exact sentence. `noPath()` (lines 257 to 259) checks that standard error holds none of the paths of the repository, the home folder, the guides and the package.
- Two more files that the ticket does not name build project folders. `cstack/test/audit-chained-close.test.ts` writes into `p` (line 57). `cstack/test/e2e/resolve-issue.test.ts` writes into `e2e-project` (line 102), and line 485 checks that the audit output holds no path. `cstack/test/marker-warning.test.ts` line 70 creates only the empty projects folder.

**Constraint: the audit and the measure print no path.** Three tests guard it: `noPath()` in `audit.test.ts`, the block "nothing private leaves the command" in `measure.test.ts` (line 489), and line 485 of the e2e test. The retro guide (`cstack/guides/resolve-issue/retro.md` line 31) copies every sentence of standard error that starts with `cstack audit:` into `docs/retros/`, which this public repository commits. A folder name is the path with its slashes turned into `-`. So the names that scope item 5 adds to the message would carry the home folder name of the user and the paths of the worktrees into a public retrospective. `cstack/test/fixtures-public.test.ts` finds `/Users/<name>` paths, but not their dashed form, so no test would catch it. The question round asks about it.

**README.** The section "Measure a run" (the paragraph at line 134) says the command counts every session whose working folder is the repository or a folder inside it. Scope item 7 changes this paragraph. The audit paragraph (line 74) names `--home` but does not quote the sentence of a missing session.

**Governing decisions.** The default of open question 1 of the project applies: compute the folder name of each worktree and each planned path, in both forms. The CTO review block of the ticket accepts the sibling limit, drops a session that started outside every path, and forbids a fallback that reads every folder. `sessions.ts` holds no `WHY:` or `DECISION:` comment. The two `WHY:` comments of `moments.ts` (line 82) and `audit.ts` (line 142) concern other parts. No ADR covers the session search.

**History and risks.** `sessions.ts` changed five times. The last change, 477edc0, split the session search out of `cstack measure` so that the audit could reuse it. It usually changes with `moments.ts`, `commands/measure.ts` and `measure.test.ts`. The main risk is in the tests: their folder names are fixed today, so the fixture copy must compute the folder name from the temporary path. On macOS the temporary folder `/var/folders/…` resolves to `/private/var/folders/…`, so a test must name its folder after the form that Claude Code would use.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The search lists every folder of the projects folder and reads every session file in it. Source: `cstack/src/measure/sessions.ts`, line 95: "const entries = await readdir(projects, { withFileTypes: true })"
- Only the root of the run and the planned paths count, never another listed worktree. Source: `cstack/src/measure/sessions.ts`, line 90: "if (deepest !== undefined) return deepest === root || plannedPaths.has(deepest);"
- The audit exits with 3 and one fixed sentence when it finds no main session. Source: `cstack/src/commands/audit.ts`, line 122: "return fail(3, "no session file of this run was found.");"
- The root of the run is the resolved top folder of the repository. Source: `cstack/src/measure/moments.ts`, line 78: "root = realpathSync((await git(dirname(plan), ["rev-parse", "--show-toplevel"])).trim());"
- A planned path that starts with `~/` is expanded with the real home folder, never with `--home`. Source: `cstack/src/measure/moments.ts`, line 140: "join(homedir(), path.slice(2))"
- The audit tests check that standard error holds no path of the test. Source: `cstack/test/audit.test.ts`, line 258: "for (const path of [s.repo, s.home, s.guides, s.pkg]) expect(stderr).not.toContain(path);"
- The retrospective copies every sentence of standard error that starts with `cstack audit:`. Source: `cstack/guides/resolve-issue/retro.md`, line 31: "Under the code block, copy each sentence from standard error that starts with the words cstack audit and a colon."
- The measure tests name their project folder freely. Source: `cstack/test/measure.test.ts`, line 159: "const dir = join(home, ".claude", "projects", "-some-folder");"
- A test that the ticket does not name builds a project folder. Source: `cstack/test/audit-chained-close.test.ts`, line 57: "const folder = join(home, ".claude", "projects", "p");"
- The end-to-end test builds a project folder too. Source: `cstack/test/e2e/resolve-issue.test.ts`, line 102: "const folder = join(auditHome, ".claude", "projects", "e2e-project");"
- Every sentence of the audit on standard error starts with `cstack audit:`. Source: `cstack/src/commands/audit.ts`, line 28: "io.stderr(`cstack audit: ${sentence}\n`);"
- The check of public text finds a home path only in its slash form. Source: `cstack/test/helpers/fixtures-public.ts`, line 13: "const rule = /\/(?:Users|home)\/([A-Za-z0-9_](?:[A-Za-z0-9._-]*[A-Za-z0-9_-])?)(?:\/[^\s"'<>]*)?/g;"
- The measure tests already make a folder unreadable with chmod. Source: `cstack/test/measure.test.ts`, line 205: "chmodSync(helpers, 0o000);"
- The continuous integration runs on macOS. Source: `.github/workflows/ci.yml`, line 18: "runs-on: macos-latest"
- The search builds the projects folder from the home folder only, so it ignores `CLAUDE_CONFIG_DIR`. Source: `cstack/src/measure/sessions.ts`, line 78: "const projects = join(home, ".claude", "projects");"
- Claude Code names the project folder of a working folder by replacing every character other than a letter or a digit with `-`, and it cuts a name longer than 200 characters to its first 200 characters, followed by `-` and a hash. Source: the user, on 2026-12-07

## Decisions

- Compute the folder name of a path as Claude Code does: replace every character other than `a` to `z`, `A` to `Z` and `0` to `9` with `-`. When the result is longer than 200 characters, keep its first 200 characters. (2026-12-07, a tested answer that the user confirmed, Blocking question 1)
- Compute a name for the root of the run and for each planned path, each in its written form and in its resolved form. A listed worktree that is neither the root nor a planned path gives no name. (2026-12-07, from the ticket, scope item 2)
- List the names of the folders under `<home>/.claude/projects`, and open only a folder whose name equals one of the computed names or starts with one of them followed by `-`. Never list or open the files of any other folder. (2026-12-07, from the ticket, scope item 3)
- Keep the time window, the check of the working folders of each session, and the search for helper transcripts as they are. (2026-12-07, from the ticket, scope item 4)
- Never fall back to reading every folder when no name matches. The audit fails with exit code 3 instead. (2026-12-07, from the CTO review block of the ticket, point 3)
- A session that started outside every path of the run, then moved into it, is no longer found. This is accepted. (2026-12-07, from the CTO review block of the ticket, point 2)
- A sibling path whose name starts with the same characters, such as `repo-old` next to `repo`, also matches. Its sessions are opened, and the check of the working folders drops them. This is accepted, and the README says it. (2026-12-07, from the CTO review block of the ticket, point 1)
- Write the naming rule in a `WHY:` comment next to the function that computes the name, with a sample path such as `/home/user/repo`. Never copy a real folder name of this machine into the repository. (2026-12-07, from the ticket, scope item 1)
- When no session is found, `cstack audit` keeps its sentence "no session file of this run was found." and adds the names of the project folders it looked for. (2026-12-07, from the ticket, scope item 5)
- In that sentence, a name that starts with the folder name of the real home folder of the account, followed by `-`, shows `<home>` in place of that part, as in `<home>-work-repo`. Compute it from the real home folder, never from `--home`. A name of a path outside the home folder is printed in full. (2026-12-07, the user's answer to Blocking question 2)
- Test the function that computes a folder name with literal pairs of invented paths and expected names, such as `/home/user/repo.x_y` giving `-home-user-repo-x-y`. Cover a dot, an underscore, a hidden folder that gives `--x`, and a path longer than 200 characters. The fixture tests may then compute their folder names with the same function, because their temporary paths are random. (2026-12-07, accepted by default by the user)
- Prove that an unrelated folder is never opened by making it unreadable with `chmod 000`, then checking that the count of unreadable files stays at zero. Do not spy on `node:fs`. Restore the mode in a `finally` block. (2026-12-07, accepted by default by the user)
- Give the home folder to hide to the code that builds the sentence as an argument, so that a test can check `<home>` without changing the `HOME` of the process. (2026-12-07, accepted by default by the user)
- Extend `findHomePaths()` in `cstack/test/helpers/fixtures-public.ts` so that it also reports the dashed form of a home path, such as `-Users-<name>-` or `-home-<name>-`, with the same reserved sample names. Only match a dashed form that starts a word, because plan file names such as `refuse-the-home-folder-path` hold the word pair home and folder joined by dashes inside a word. (2026-12-07, accepted by default by the user)
- Replace the existing case "cstack audit inputs > refuses a run with no session file" with the new case "cstack audit inputs > names the project folders it looked for when it finds no session file", which expects the new sentence. (2026-12-07, the user's answer at the approval gate)
- `cstack measure` keeps its sentence "no main session of this run was found." unchanged. Only the sentence of `cstack audit` names the folders. (2026-12-07, an assumption not asked)
- Update every test that builds a project folder so that the folder has the name that the rule gives to its working folder. This includes `cstack/test/audit-chained-close.test.ts` and `cstack/test/e2e/resolve-issue.test.ts`, which the ticket does not name. (2026-12-07, an assumption not asked)
- In the paragraph of "Measure a run" in `README.md`, say that the command opens only the project folders of the run, and say the sibling limit. (2026-12-07, from the ticket, scope item 7)

## Architecture

The approach is locked by the ticket and the answers of the question round. A pure function computes the folder name. `findRunFiles()` opens only the folders whose names match, first for the written paths, then also for their resolved forms. The audit prints the names it looked for, with `<home>` for the part that comes from the home folder. No new decision since the question round.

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

### Unit 1: Compute the folder name that Claude Code gives to a working folder
- Files: `cstack/src/measure/sessions.ts`, `cstack/test/measure.test.ts`, `cstack/test/measure-worktrees.test.ts`, `cstack/test/audit.test.ts`, `cstack/test/audit-chained-close.test.ts`, `cstack/test/e2e/resolve-issue.test.ts`
- Test: `cstack/test/measure.test.ts`: projectFolderName > gives the name that Claude Code gives to the project folder of a path
- Minimum code: In `sessions.ts`, export `projectFolderName(path: string): string`, which returns `path.replace(/[^a-zA-Z0-9]/g, "-").slice(0, 200)`. Above it, write a `WHY:` comment that states the rule of Claude Code with the sample `/home/user/repo.x_y`, which gives `-home-user-repo-x-y`. The comment also says that Claude Code cuts a name longer than 200 characters and adds `-` and a hash, so the cut name followed by `-` still finds the folder. The new case checks three literal pairs: `/home/user/repo.x_y` gives `-home-user-repo-x-y`, `/home/user/.config/x` gives `-home-user--config-x`, and `/home/user/` followed by 240 times `a` gives `-home-user-` followed by 189 times `a`. Then change every test helper that writes a project folder, so that it names the folder with `projectFolderName()` of the resolved working folder of its session, as Claude Code does. In `measure.test.ts`, these are `session()` (named after the `cwd` of the session), `oneSession()`, the helper-folder case, and `copyScenario()`, which copies the fixture folder `-repo` under the name of the resolved repository. In `measure-worktrees.test.ts`, `copyWithPaths()` copies the fixture folders `-repo`, `-child`, `-other` and `-sibling` under the names of `REPO`, `CHILD`, `OTHER` and `SIBLING`, and the nested case names its folder after the nested worktree. In `audit.test.ts` (lines 202 and 418) and `audit-chained-close.test.ts` (line 57), the folder `p` takes the name of the resolved repository. In `e2e/resolve-issue.test.ts`, the folder `e2e-project` takes the name of the resolved project, and the list of paths at line 485 follows it. Do not rename the fixture folders on disk. The search still reads every folder in this unit, so every existing case keeps passing.
- Refactor: none
- Commit message: feat(cli): compute the folder name that Claude Code gives to a working folder
- Depends on: none

### Unit 2: Open only the project folders named after the paths of the run
- Files: `cstack/src/measure/sessions.ts`, `cstack/test/measure.test.ts`
- Test: `cstack/test/measure.test.ts`: cstack measure > which sessions belong to the run > never opens a project folder named after another path, even when its session worked in the run
- Negative criterion 1: cstack measure > which sessions belong to the run > never opens a project folder named after another path, even when its session worked in the run
- Minimum code: In `findRunFiles()`, compute the names of the root and of each path of `planned` as written, with `projectFolderName()`, without duplicates. Do not compute names from `plannedPaths` in this unit, because unit 3 adds the resolved forms. Keep the list of the projects folder at line 95, but keep only a folder whose name equals one of the names or starts with one of them followed by `-`. Never call `listDir()` or `readLines()` on any other folder. The new case writes one session whose `cwd` is the repository into the folder named after the repository. It writes a second session, whose `cwd` is the repository too, into a folder named after another temporary path. It makes that second folder unreadable with `chmod 000`, and restores its mode in a `finally` block. It expects `main sessions: 1` and `unreadable files: 0`. The existing case "counts a session in a subfolder of the root, even one that is gone" then proves that a session started in a subfolder is still found, because unit 1 names its folders after their own working folders.
- Refactor: none
- Commit message: feat(cli): open only the project folders of the run in cstack audit and cstack measure
- Depends on: 1

### Unit 3: Also look for the folder named after the resolved form of a planned path
- Files: `cstack/src/measure/sessions.ts`, `cstack/test/measure-worktrees.test.ts`
- Test: `cstack/test/measure-worktrees.test.ts`: cstack measure with child worktrees > finds the session of a child worktree that the plan names through a symbolic link
- Minimum code: In `findRunFiles()`, also compute the name of the resolved form of each planned path. The set `plannedPaths` (line 84) already holds both forms, so compute the names from it. The new case makes a symbolic link to the folder that holds the child worktree, and writes the `- Worktree:` line of the plan through that link. The session of the child stays in the folder named after its real path, as Claude Code would save it. The case expects `main sessions: 3` and `input tokens: 111`, with an empty standard error.
- Refactor: none
- Commit message: feat(cli): find the project folder named after the resolved form of a path of the run
- Depends on: 2

### Unit 4: Name the folders that the audit looked for, with <home> for the home folder
- Files: `cstack/src/measure/sessions.ts`, `cstack/src/commands/audit.ts`, `cstack/test/audit.test.ts`
- Test: `cstack/test/audit.test.ts`: namesForMessage > writes <home> in place of the part that comes from the home folder
- Test: `cstack/test/audit.test.ts`: cstack audit inputs > names the project folders it looked for when it finds no session file
- Minimum code: Add `folderNames: string[]` to `RunFiles`. It holds the names that `findRunFiles()` looked for: the root first, then each planned path, the written form before the resolved form, without duplicates. Export `namesForMessage(names: string[], homes: string[]): string[]` from `sessions.ts`. It computes `projectFolderName()` of each home folder. A name that equals one of these home names, or starts with it followed by `-`, gets `<home>` in place of that part. It keeps the order and drops duplicates. Its case checks `namesForMessage(["-Users-user-work-repo", "-Users-user", "-Users-" followed by "userx-repo", "-private-var-x", "-Users-user-work-repo"], ["/Users/user"])`, which gives `["<home>-work-repo", "<home>", "-Users-" followed by "userx-repo", "-private-var-x"]`. In `audit.ts`, give `namesForMessage()` the real home folder, `homedir()`, and its resolved form when it resolves, never the value of `--home`. Then replace the sentence of line 122 with `no session file of this run was found. It looked for these project folders: <names, joined by ", ">.` The new audit case runs the audit with no session file and expects exit code 3 and exactly `cstack audit: no session file of this run was found. It looked for these project folders: ${projectFolderName(realpathSync(s.repo))}.\n` on standard error, then calls `noPath()`.
- Refactor: none
- Commit message: feat(cli): name the project folders that cstack audit looked for when it finds no session
- Depends on: 3

This unit changes an existing case on purpose. The case "cstack audit inputs > refuses a run with no session file" expects the old sentence, and the new case "names the project folders it looked for when it finds no session file" replaces it. The installed `cstack` 0.4.1 does not read `- Changes test:` lines yet, so this note records it.

### Unit 5: Catch a home path written with dashes in public text
- Files: `cstack/test/helpers/fixtures-public.ts`, `cstack/test/fixtures-public.test.ts`
- Test: `cstack/test/fixtures-public.test.ts`: findHomePaths > reports a home path written with dashes, as in the name of a project folder
- Minimum code: In `findHomePaths()`, add a second pattern for a home path written with dashes, such as `-Users-<name>-…` or `-home-<name>-…`. It matches only when the first dash starts a word, so no letter, digit or dash comes right before it. It reports the text up to the next space or quote, and it skips the reserved sample names, as the first pattern does. The new case expects `findHomePaths` on the text "folder " followed by a dashed path with the unreserved name `jane` to report that path alone. In the same case, `findHomePaths("-home-user-repo")` and `findHomePaths("refuse-the-home-folder-path")` both give `[]`.
- Refactor: none
- Commit message: test(tests): report a home path written with dashes in public text
- Depends on: none
Note of cstack unit red: these cases are not named in this unit, and they passed before the code existed: "every committed plan and retrospective > docs/plans/2026-11-17-7-scaffold-the-cstack-command-line-tool.md holds no home folder path", "every committed plan and retrospective > docs/plans/2026-11-17-8-make-the-repository-the-source.md holds no home folder path", "every committed plan and retrospective > docs/plans/2026-11-18-10-check-the-machine-with-cstack-doctor.md holds no home folder path", "every committed plan and retrospective > docs/plans/2026-11-18-11-measure-the-tokens-and-the-time-of-a-run.md holds no home folder path", "every committed plan and retrospective > docs/plans/2026-11-18-13-define-the-plan-file-format-the-phase-order-and-the-command-list.md holds no home folder path", "every committed plan and retrospective > docs/plans/2026-11-18-14-read-and-check-the-per-repository-settings-file.md holds no home folder path", "every committed plan and retrospective > docs/plans/2026-11-18-16-read-the-plan-and-check-the-helper-reports.md holds no home folder path", "every committed plan and retrospective > docs/plans/2026-11-18-18-commit-one-unit-at-a-time-and-order-the-units-that-share-files.md holds no home folder path", "every committed plan and retrospective > docs/plans/2026-11-18-21-write-the-short-resolve-issue-skill-and-the-guides-of-the-planning-phases.md holds no home folder path", "every committed plan and retrospective > docs/plans/2026-11-18-22-rewrite-the-executor-and-implementer-prompts-and-the-guides-of-the-build-phases.md holds no home folder path", and 292 more.

### Unit 6: Say in the README which project folders the search opens
- Files: `README.md`
- No test: this unit changes documentation only.
- Minimum code: In the section "Measure a run", replace the sentence "Then it counts every session whose working folder is the repository, or a folder inside it, and that was active between those two dates." with these sentences. "Then it opens only the project folders of the run under `~/.claude/projects`, never the folders of your other projects. Claude Code names a project folder after the working folder of its sessions, with every character other than a letter or a digit turned into `-`. The command computes that name for the repository and for each child worktree that the plan names. It opens a folder whose name is one of these names, or starts with one of them followed by `-`. So a sibling folder whose name starts the same way, such as `repo-old` next to `repo`, is opened too, and its sessions are then dropped. A session that started outside the repository and then moved into it is not found. The command counts every session there whose working folder is the repository, or a folder inside it, and that was active between those two dates. `cstack audit` uses the same search. When it finds no session, it names the folders it looked for, with `<home>` in place of the part that comes from your home folder."
- Refactor: none
- Commit message: docs: say that cstack measure and cstack audit open only the project folders of the run
- Depends on: 4

## Documentation duties

- The README, section "Measure a run": applies, written to `README.md` by unit 6.
- The `WHY:` comment of the naming rule: applies, written to `cstack/src/measure/sessions.ts` by unit 1.
- The specification page: applies, written to `docs/projects/run-lessons-into-checks.md`. Open question 1 of its section 9 gets its answer, with a link to the pull request.
- A comment on the ticket: applies, written to #161.
- The dependent tickets: does not apply, because the ticket feeds none.
- A decision record: does not apply, because the change follows the ticket and adds no structural decision.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: The naming rule of Claude Code
Can the search rely on this rule? Claude Code names the project folder of a working folder by replacing every character other than a letter or a digit with `-`. When the name is longer than 200 characters, it keeps the first 200 characters, then adds `-` and a short hash of the path. On macOS it names the folder after the resolved path, so a session started in `/tmp/x` is stored under `-private-tmp-x`. I checked it: the program of Claude Code 2.1.337 holds this rule, and the 312 project folders of this machine agree with it. Its program also holds an override that names the folder another way in some modes, and I did not find which modes.
- For: the user
- Answer: yes, the search relies on this rule. The user, on 2026-12-07, in the question round.

### Question 2: The folder names in the sentence of the audit
When the audit finds no session, the ticket asks it to name the project folders it looked for. A folder name is the path with its slashes turned into `-`, so it holds the name of the home folder of the user. The retrospective copies this sentence into `docs/retros/`, which is public. Should the audit write the part that comes from the home folder as `<home>`, as in `<home>-work-repo`? The other choice is to print no name at all, only how many folders it looked for.
- For: the user
- Answer: write the part that comes from the home folder as `<home>`. The user, on 2026-12-07, in the question round.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- When no session is found, the sentence of `cstack audit` names the project folders it looked for, and it writes the part that comes from the home folder of the user as `<home>`. Blocking question: 2

## Review log

Impact notes. Only `findRunFiles()` and `RunFiles` changed in shape; their two callers are `cstack/src/commands/audit.ts` and `measureSessions()` in `sessions.ts`, and both were checked. `RunFiles` gained `folderNames`, which no other code builds by hand. The tests that build project folders were all moved to folder names from `projectFolderName()`. The usual companions of `sessions.ts` are `moments.ts`, `commands/measure.ts` and `measure.test.ts`, and none needs a change. No `WHY:` or `DECISION:` comment conflicts with the change.

Findings of the four reviewers. Correctness, security and conventions found nothing at high confidence. Simplicity found two small cuts. I applied the first one, which builds the list of wanted folder names once, as a refactor commit. I declined the second one, which drops the guard around the resolved home folder, because the guard keeps the audit from throwing when the home folder is gone. Follow-ups, not fixed here: a planned path that equals the home folder would make the search open every project folder under it, and the test that uses `chmod 000` proves less when it runs as the root user. The full `npm run typecheck` and `npm test` pass (2145 tests).

Independent review: it changed nothing and found no bug. It raised one point that I fixed: my own refactor had given an outer variable the same name as an inner one in `findRunFiles()`, so I renamed the outer one to `wantedNames` in a second refactor commit, and the type check and the three affected test files pass. Judgment calls for the pull request body: a planned path that equals the home folder would make the search open every project folder under it, which should become a ticket; and the test that uses `chmod 000` proves less when it runs as the root user.

## Briefing

### What you should know about what was built

The search for session files now opens only the project folders named after the root of the repository and the paths of the plan. When the audit finds nothing, it names those folders, with `<home>` in place of your home folder. This does what the ticket asked, the negative criterion included. I checked it on this very ticket: the code of the branch opens 1 of the 312 project folders of the machine. It finds the same 2 main sessions and 15 helper transcripts as the installed `cstack` 0.4.1, and the audit takes under one second instead of 16. You have nothing special to do at merge time.

**What to watch**

- If Claude Code changes its naming rule, or uses the other naming of some modes, the audit fails with code 3 and lists the folders it looked for. `cstack measure` only says "no main session of this run was found.", without the names. If you see that sentence on a real ticket, suspect the naming rule first.
- A session that started outside the worktree and then moved into it is no longer counted. The CTO review of the ticket accepted this, but the loss is silent: `cstack measure` just gives lower totals. On the first tickets after the merge, check that the count of main sessions looks right.
- If the root of the repository, or a `- Worktree:` path of a plan, is your home folder itself, its name starts every project folder name. The search then opens them all, as it did before. That is no worse than today, so I do not think it needs a ticket.

### Details

I built the code of the branch into a scratch folder with `tsc -p tsconfig.build.json --outDir`, and ran `audit` and `measure` on this plan file, then ran the installed `cstack` 0.4.1 on the same file. The standard output of the two audits is identical. Both measures report 2 main sessions, 15 helper transcripts, no skipped line and no unreadable file. Their token totals differ by less than one percent, because the live session of this ticket grew between the two calls. The new audit took 0.9 seconds and the old one 16.1 seconds. Only 1 of the 312 folders under the projects folder has the wanted name or starts with it followed by `-`. I did not rerun the full test suite: the hand-off log records 2156 passing tests after the rebase. The code is `projectFolderName()` (`cstack/src/measure/sessions.ts` line 30), the set of wanted names (line 117), the filter (line 124), `namesForMessage()` (line 76), and the new sentence of the audit (`cstack/src/commands/audit.ts` line 131). The change only reads files, so a revert of the feature commits rolls it back completely.

The naming rule can fail in two ways: Claude Code changes it, or a session runs in one of the modes where an override names the folder another way. The audit then exits with 3 and names the folders it looked for, as the CTO review block of the ticket wants. `cstack measure` keeps its sentence without the names (`cstack/src/commands/measure.ts` line 82), by the decision "`cstack measure` keeps its sentence", which was an assumption not asked. By default nothing changes, and a maintainer who sees that sentence must think of the naming rule alone. Adding the names to the sentence of the measure would be a small later change. The open question about the override modes is already listed under "Non-blocking questions".

A session that started outside every path of the run and then moved into it is dropped, by point 2 of the CTO review block of the ticket, which is locked. The audit fails loudly only when no main session at all is found. When one of two main sessions is dropped, the measure gives lower totals with no warning. So the first runs after the merge are worth a glance.

A root or planned path equal to the home folder gives a name, such as `-Users-user`, that starts every project folder name of the account. The search then opens every folder, which is the old behaviour. The root is the top folder that git gives (`cstack/src/measure/moments.ts` line 78), so this needs a home folder that is itself a git repository holding the plan. Only older versions of `cstack` wrote `- Worktree:` lines. Both reviews raised it as a follow-up. This new question is non-blocking, for the maintainer of `cstack`: "Should the session search refuse a root or a planned path that is the home folder, so that it never opens every project folder of the account?" I recommend no ticket for now, because the worst case equals the behaviour before this change. The other follow-up of the reviews, that the `chmod 000` test proves less under the root user, does not matter here, because the continuous integration runs on macOS without root (`.github/workflows/ci.yml` line 18).

Both blocking questions of the question round are resolved. Blocking question 1, the naming rule, was answered yes. The code follows it, and the literal pairs of the unit 1 test pin it. Blocking question 2 was answered with `<home>`, computed from `homedir()` and its resolved form, never from `--home`. The guard for dashed home paths in `cstack/test/helpers/fixtures-public.ts` closes the gap that the question round found. The reading of `<home>/.claude/projects` without `CLAUDE_CONFIG_DIR` is unchanged (`cstack/src/measure/sessions.ts` line 95), as the question round expected, and stays a possible later ticket.

The build followed the plan. The only difference is that the resolved forms come from `resolveLoose()` on the root and on each planned path, rather than from the set `plannedPaths`. The result is the same. The specification page has its answer but no link to the pull request yet, because the pull request did not exist before the push. That link can be added in a later documentation commit, or left out, since the ticket links the pull request.

I checked security, data model lock-in, scale, failure and rollback, user-facing edge cases, operations and cost, reversibility, and hidden coupling. Beyond the points above, I found nothing: the retrospective copies the sentences of the audit, and those now hold `<home>` and no user name.

## Non-blocking questions

- In some modes, Claude Code names the project folder in another way, and this run did not find which modes. When a run happens in such a mode, the audit fails and names the folders it looked for. For: the maintainer of `cstack`.
- Should the session search refuse a root or a planned path that is the home folder, so that it never opens every project folder of the account? For: the maintainer of `cstack`.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): make cstack audit and cstack measure open only the project folders of the run

````markdown
## What this changes

`cstack audit` and `cstack measure` used to open the session files of every project on the computer. Now they open only the project folders that belong to the run.

Claude Code names a project folder after its working folder, with every character other than a letter or a digit turned into a dash. The search computes that name for the root of the run and for each planned worktree, in the written form and in the resolved form. It opens a folder only when its name equals one of these names or starts with one of them followed by a dash. There is no fallback that reads all folders.

When the audit finds no session, it still exits with 3. Its message now names the folders it looked for. The part that comes from the real home folder is shown as `<home>`, because the retrospective copies this message into a public file. The message of `cstack measure` does not change.

## Decisions and limits

The naming rule was confirmed by the user, and the `WHY:` comment in `cstack/src/measure/sessions.ts` states it with an invented sample path. Three limits were accepted by the review of the ticket. A sibling folder such as `repo-old` next to `repo` is opened, and its sessions are then dropped by the check of the working folders. A session that started outside the run and moved into it is not found. In some modes Claude Code names the folder another way, and then the audit fails and shows the names it looked for. The README says the first two limits.

## Beyond the ticket

The test helper `findHomePaths()` now also reports a home path written with dashes, because the new message could carry one. Every test that builds a project folder now uses the same naming function, including `audit-chained-close.test.ts` and the end-to-end test, which the ticket did not name.

## Files touched

`cstack/src/measure/sessions.ts`, `cstack/src/commands/audit.ts`, the tests in `cstack/test/`, `README.md` and the project page `docs/projects/run-lessons-into-checks.md`. The plan is `docs/plans/2026-12-07-161-make-cstack-audit-read-only-the-session-folders-of-the-run.md`.

## Review

Four reviewers and an independent reviewer found no bug. One simplicity cut and one naming fix were applied as refactor commits. Two follow-ups are left. A planned path that equals the home folder would make the search open every project folder under it. The test that uses `chmod 000` proves less when it runs as the root user. `npm run typecheck` and `npm test` pass.

## Open questions, not needed for this pull request

This pull request can be merged without these answers.

- In some modes, Claude Code names the project folder in another way, and this run did not find which modes. When a run happens in such a mode, the audit fails and names the folders it looked for. For: the maintainer of `cstack`.
- Should the session search refuse a root or a planned path that is the home folder, so that it never opens every project folder of the account? For: the maintainer of `cstack`.

Fixes #161
````

## Documentation

- Comment on ticket #161 (https://github.com/gambitl/claude-code-stack/issues/161): posted with `cstack tracker comment`.
- Specification page `docs/projects/run-lessons-into-checks.md`: open question 1 of section 9 now has its answer. The link to the pull request is not there yet, because the pull request does not exist before the push.
- Dependent tickets: none, because the ticket feeds none.
- Decision record: none, as the plan says.
- README, section "Measure a run" and the `WHY:` comment in `cstack/src/measure/sessions.ts`: written by units 6 and 1.

## Executor notes

- Unit 5 got stuck at first: the public-text test of plan files matched dashed home samples in this plan (for example the sample for the new pattern). I reworded those samples in the plan and resumed the implementer, which then committed.
- `cstack unit red` added a long note to the plan file about passing cases; I left it in.
- The simplicity review asked for a refactor that I did myself, and it created a shadowed variable that the independent reviewer caught; I renamed it.

## Hand-off log

<one entry per executor run, dated: what the run did and which report it returned. The user's answers go in "Decisions", not here.>

- 2026-12-07, executor run 1: moved #161 to "in progress", created the branch gambitl/audit-session-folders, started the build.
- 2026-12-07, executor run 1, build phase: all six units committed (unit 5 after one rewording of the plan). Rebased onto main without conflicts (20 new commits); typecheck and the full test run pass (2156 tests).
- 2026-12-07, executor run 1, ready phase: drafted the pull request, closed the build and returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan**

**The audit message writes your home folder as `<home>`, as in `<home>-orca-repo`.** When the audit finds no session, it will name the folders it looked for. A folder name is the path with `-` in place of `/`, so it holds your user name. The retrospective copies that sentence into `docs/retros/`, which is public. No test catches a path written with dashes. I recommend `<home>`, computed from your real home folder and not from `--home`, which points to a fake folder in the tests. A path outside your home folder stays written in full, which I find acceptable. The other choice, printing only how many folders were searched, would no longer show a change of the naming rule.

**I will do this unless you say no**

- I test the function that computes the name on literal paths, such as `/home/user/repo.x_y`, which gives `-home-user-repo-x-y`, and a path longer than 200 characters. If the tests only built their folders with that same function, an error in the rule would go unseen. Accepted by default by the user, on 2026-12-07.
- To prove that an unrelated folder is never opened, I make it unreadable with `chmod 000` and check that the count of unreadable files stays at zero. `measure.test.ts` already does this, and the continuous integration runs on macOS without root. I avoid spying on `node:fs`, which is fragile with ES modules. Accepted by default by the user, on 2026-12-07.
- The home folder to hide reaches the message as an argument, so the test checks `<home>` without changing the `HOME` of the process. Accepted by default by the user, on 2026-12-07.
- I extend the test helper that guards public text so it also catches the form `-Users-<name>-`. Today it sees only `/Users/<name>`. Accepted by default by the user, on 2026-12-07.

**I checked it myself**

The naming rule of Claude Code keeps letters and digits, turns everything else into `-`, and cuts at 200 characters. The program 2.1.337 holds it, and the 312 project folders of the machine follow it, so I rely on it.

**Good to know**

- `cstack` always reads `<home>/.claude/projects` and ignores `CLAUDE_CONFIG_DIR`. Sessions saved under another config folder are never found. This is not this ticket, but the new message will make the case visible.
- In some modes Claude Code names the folder another way. The audit then fails loudly with the names it looked for, as planned.
- The audit and the measure will get much faster, because they no longer read every session of the machine.

#### Details

The `<home>` question is blocking, and only the user can answer it, because it changes a message that the ticket fixes (scope item 5) and touches the public text rule. The retro guide copies every `cstack audit:` sentence of standard error into the retrospective (`cstack/guides/resolve-issue/retro.md` line 31, `cstack/src/commands/audit.ts` line 28). `noPath()` (`cstack/test/audit.test.ts` line 258) checks raw paths only, and `findHomePaths()` (`cstack/test/helpers/fixtures-public.ts` line 13) matches only `/Users/<name>` and `/home/<name>`, so a dashed home path would reach `docs/retros/` with no failing test. The names come from real paths: the root is the resolved top folder of the repository (`cstack/src/measure/moments.ts` line 78), and planned paths expand `~/` with `homedir()` (`moments.ts` line 140). The value of `--home` only says where the projects folder is, and in the tests it is a fake temporary folder that never contains the repository. So the part to hide must be the real home folder, in its written and its resolved form, and it must be replaced on the path before the slashes become dashes. Replacing on the dashed string would also hide the start of another home folder whose name begins with the same letters. That is harmless but imprecise. A path outside the home folder, such as a repository on an external volume, stays printed in full. This is accepted, because the retrospectives of this repository only cover runs of this repository. I rejected printing only a count, and printing nothing, because both lose the goal of scope item 5. By default, the plan already records `<home>` under "Changes to what the ticket fixes", waiting for the answer to Blocking question 2.

The test of the naming function should use literal inputs and literal expected names. Most fixture tests will compute their folder name with the production function, because the temporary path is random. Those tests would pass with a wrong rule, since code and tests agree. One case with hard-coded pairs, including dots, underscores, a hidden folder that gives `--x`, and a path over 200 characters, pins the rule itself. This is non-blocking, and by default I add it.

For the negative criterion, the acceptance allows a spy on the reads or an unreadable file. A spy on `readdir` or `createReadStream` needs `vi.mock` of `node:fs/promises` and `node:fs`, which is brittle with ES modules and named imports. Making the unrelated folder unreadable with `chmodSync(folder, 0o000)` follows a pattern that `cstack/test/measure.test.ts` line 205 already uses, and the count of unreadable files then proves that the folder was never listed. This only works for a user that is not root. The continuous integration runs on `macos-latest` (`.github/workflows/ci.yml` line 18), where that holds. Non-blocking, and by default I use chmod.

The home folder used for `<home>` should be an argument of the code that writes the message, with `homedir()` as the value in production. The audit tests run the command in the same process (`cstack/test/audit.test.ts`, the `audit()` helper), so changing `process.env.HOME` would leak into other cases. Non-blocking, and by default I pass it as an argument.

Extending `findHomePaths()` to the dashed forms `-Users-<name>-` and `-home-<name>-` closes the gap above for every future text in `docs/plans/` and `docs/retros/`. The reserved sample names `user`, `someone` and `runner` must stay allowed in the dashed form too. The change must be checked against the existing files of those folders before it lands. This is non-blocking, and by default I do it in the same pull request, in its own commit with the `tests` scope.

The naming rule (Blocking question 1) was answered by a test in the question round: the code mapping reports the rule in the bundle of Claude Code 2.1.337 and its agreement with 312 project folders. I did not repeat the bundle search. My own plain-text search of the binary did not find the expression, probably because the bundle stores it in another form, and I did not dig further. The project folder of this very conversation follows the rule. I rely on the evidence of the round. The override that names the folder another way in some modes stays a non-blocking open point. The audit then fails with exit code 3 and the names it looked for, which is what the CTO review block of the ticket wants.

The search builds the projects folder as `<home>/.claude/projects` (`cstack/src/measure/sessions.ts` line 78), so a session saved under a folder set by `CLAUDE_CONFIG_DIR` is never found, by the old search or the new one. This is out of scope and non-blocking. It could become its own ticket: read `CLAUDE_CONFIG_DIR` when `--home` is not given.

A planned path that is the home folder itself, or another broad parent, would give a name that is a prefix of many project folders, so the search would again open them all. The `- Worktree:` lines are written only by older versions of cstack, and the check of working folders already accepts such sessions today, so I do not raise it further.

The locked decisions were not reopened: the three points of the CTO review block of the ticket (sibling limit, sessions that move into the run, no fallback) and the default of open question 1 of the project. I checked data model lock-in, scale, failure and rollback, operations and cost, and reversibility, and found nothing more: the change is read-only, a revert is one commit, and the search only gets cheaper.

### Open questions and answers

1. Can the search rely on the naming rule of Claude Code that I found? Blocking question 1. Recommended answer: yes, because the program and the folders of this machine agree. The user answered yes on 2026-12-07.
2. How does the sentence of the audit name the folders without a path of the user? Blocking question 2. Recommended answer: write the part that comes from the home folder as `<home>`, because it keeps the goal of scope item 5 and leaks no name. The user chose `<home>` on 2026-12-07.
3. Non-blocking: in some modes, Claude Code names the project folder in another way, and I did not find which modes. The audit then fails with the names it looked for, as the CTO review block of the ticket wants. Open, not needed for this ticket.
4. Not asked: a path longer than 200 characters. The search cuts the computed name at 200 characters, so the prefix form `<name>-` still finds the folder without copying the hash. Written under `## Decisions`.
5. Not asked: the tests that the ticket does not name, and the sentence of `cstack measure`. Both are written under `## Decisions`.
6. The four defaults of the advisor about the tests. The user first asked whether the literal paths contradict `<home>`. I answered that they are invented sample paths such as `/home/user/...`, which the public text rule allows. The user then accepted the four, on 2026-12-07.

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
