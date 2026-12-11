# Turn run lessons into checks

Epic: https://github.com/gambitl/claude-code-stack/issues/160

## 1. Context and problem

`cstack` is the command-line tool of the `resolve-issue` skill. A run of `resolve-issue` takes one ticket to a pull request, in phases. The main conversation runs the first phases with the user, up to the approved plan. Then the executor, a helper agent, builds the plan and runs the later phases. Each phase ends when the agent runs `cstack next --done <phase>`. That command checks the plan file first, and it refuses to close the phase when something is missing. This project calls that moment the close of a phase.

At the end of each run, the skill writes a retrospective in `docs/retros/`. The `digest-retros` skill reads these retrospectives in batches and proposes changes. The digest of 2026-12-04 read 37 retrospectives, written between 2026-11-19 and 2026-12-04. It is in `docs/retros/reviewed/2026-12-04-digest.md`.

In that digest, the user gave a direction for every lesson. A check that `cstack` runs is better than a sentence in a prompt. A sentence can be skipped or misread, and the prompts are already long. A check runs every time. So the digest looked for a possible command behind each lesson. Eight lessons became short sentences in the guides and prompts, because no command can check them. Nine lessons became tickets, and the user approved all nine on 2026-12-05. This project holds those nine tickets.

The digest added three of those sentences only for the time being. Each one waits for the check of a ticket of this project, and that ticket removes it:

1. The `plan` guide asks each behaviour rule of `## Decisions` to name its unit and its own test case. US-5 checks this with `cstack`, and it removes the sentence.
2. The prompt of the independent reviewer asks it to run the tests in the foreground and wait for the result. US-7 makes the result durable, and it removes the sentence.
3. `CLAUDE.md` lists the tests that read the words of every guide. US-6 adds a script that runs those checks, and the paragraph then names the script.

These tickets do not fit epic #137, "Protect the verification loop". That epic stops a run from weakening its own tests and its git history. The tickets of this project add other checks. They check the close of several phases, the audit, the commit subjects and the report of the independent reviewer. One of them adds a test script for this repository. The user decided on 2026-12-05 that they form a new epic.

Epic #137 goes first. Its tickets #140 to #148 are open, and #140 starts soon. Several of its tickets change the same files as the tickets of this project, so those tickets wait for them. Ticket #148 measures the implementer again after the guards of #137, and it must measure only those guards. So US-5, which changes the plan format, waits for #148.

## 2. Success measures

1. In the first digest that follows the release of a check, no retrospective of a run made with that version reports again the problem that the check covers.
2. `cstack audit` opens no session file outside the project folders of the run. A test proves it with a session folder of another project.
3. The three temporary texts of the digest of 2026-12-04 are gone. The sentence of proposals 1 and 3 leaves the `plan` guide with US-5. The sentence of proposal 6 leaves the prompt of the independent reviewer with US-7. The list of tests of proposal 10 leaves `CLAUDE.md` with US-6, and the name of the script replaces it.

## 3. Personas

**The person who runs `resolve-issue`.** This is usually the maintainer. They start a run, answer its questions and approve its plan. Then they wait for the pull request. They want the run to stop only for a real reason. They do not want to relay a lost message between agents, or fix a plan file by hand after the run.

**The reviewer of a run.** This is the maintainer, or a colleague who uses `cstack`. They read the pull request, its commits and the plan file of the run. They want commit subjects that say which layer changed. They want the logs of the plan file to point at commits that exist on the branch.

**The maintainer who digests the retrospectives.** They run `digest-retros` every few weeks, and they read the output of `cstack audit` for each run. They want the audit to read only the files of the run. They also want fewer sentences in the prompts, because each check replaces one.

## 4. User stories

Each story below carries one of the nine tickets of the digest, in the same order. Story US-1 carries the ticket that the digest calls T1, and so on.

### US-1: the questions phase cannot close while a blocking question is open

As the person who runs `resolve-issue`, I want `cstack next --done questions` to refuse while a blocking question is still open, so that the run does not go on to the plan with a question I have not answered.

Today the close of the questions phase checks only that the "Blocking questions" section is filled. In the runs of #74 and #150, the phase closed while an answer still said "open". Only the start of the plan phase refused it.

- AC1: `cstack next --done questions` refuses while any answer under `## Blocking questions` is open. The message names each open question, as the start check of the plan phase does today.
- AC2: A section that holds the single word `none` still closes the phase.
- AC3: The start check of the plan phase that refuses an open question goes away, because the close of the questions phase and the close of the plan now refuse it.
- AC (negative): a run whose blocking question says `- Answer: open` cannot close the questions phase.
- AC4: A blocking question counts as answered only when its answer holds a real date in the form YYYY-MM-DD. The user decided this on 2026-12-08. Every other answer counts as open, and every check of open questions follows this rule.

### US-2: the audit reads only the session folders of the run

As the maintainer who digests the retrospectives, I want `cstack audit` and `cstack measure` to read only the session folders of the run, so that they never open the session files of another project on the same machine.

Claude Code keeps the transcript of each session in a project folder under `~/.claude/projects/`. Today `findRunFiles()` reads every project folder there, and it keeps the sessions whose working folder belongs to the run. So it opens the session files of every other project of the machine. These files can hold private text from those projects. The runs of #91 and #118 had to copy their own session folder into a temporary home folder, and pass it with `--home`. This matters for the retrospective of #140.

- AC1: `findRunFiles()` opens only the project folders that match the worktrees of the run and the paths of its plan.
- AC2: The audit and the measure of a run still find the same main sessions and helper transcripts as today.
- AC3: When no project folder matches, the audit says so and reads nothing more.
- AC (negative): a session file in the folder of another project, even one with a working folder inside the run, is never opened. A test proves it.

The naming rule of Claude Code writes `/` and `-` the same way. So a sibling path that starts with the same characters, such as `repo-old` next to `repo`, also matches by name. Its session files are opened, and the check of the working folders then drops them, as today.

### US-3: the ready phase cannot close with an empty "Hand-off log"

As the reviewer of a run, I want `cstack next --done ready` to refuse while the "Hand-off log" is empty or still holds the placeholder of the template, so that every run leaves a record of what each executor run did.

The executor writes a dated entry in the "Hand-off log" at the end of each of its runs. In the run of #132, the section was empty. In the run of #93, the placeholder line of the template stayed above the entry. Today the close of the ready phase checks only the "Pull request" and "Executor notes" sections.

- AC1: `cstack next --done ready` refuses when the "Hand-off log" has no entry.
- AC2: It also refuses when the section still holds the placeholder line of the template. The message says to delete that line.
- AC3: The `ready` guide names the new check where it lists what the close needs.
- AC (negative): a plan whose "Hand-off log" holds only the placeholder cannot close the ready phase.

### US-4: the publish phase posts the comments that need the pull request link

As the reviewer of a run, I want a ticket comment that needs the pull request link to be posted once the pull request exists, so that no comment is left out because the link did not exist yet.

The `document` phase writes the ticket comments, and it runs before `cstack publish`. So it cannot post a comment that needs the link of the pull request or the pushed branch. The runs of #97 and #104 had to leave such comments out. No condition of the steps of the guides fits this case today, so `cstack audit` cannot check it either.

- AC1: The `document` phase can mark a comment as one that waits for the pull request.
- AC2: Once `cstack publish` exits with code 0, the publish phase posts each waiting comment with the link.
- AC3: `cstack audit` counts a waiting comment as a step of the publish phase, not of the `document` phase.
- AC4: The guides say this in two sentences at most.
- AC (negative): a waiting comment is never posted when `cstack publish` stopped before the checks were green.

### US-5: the plan cannot close when a behaviour rule names no unit and no case

As the reviewer of a run, I want `cstack next --done plan` to refuse when a behaviour rule of `## Decisions` does not name the unit and the test case that build it, so that each rule has a test that fails before its code exists.

In the runs of #86, #89, #100, #112 and #118, a rule of `## Decisions` had no test case, so a bug went through to the review, or to a real run in #89. In the runs of #66 and #108, a unit read a rule of `## Decisions` and built the behaviour of a later unit. The test of the later unit then could not fail first. Today a sentence of the `plan` guide asks for this, but nothing checks it.

- AC1: A behaviour rule of `## Decisions` has a form that `cstack` can read, which names its unit and its test case. This is version 3 of the plan format.
- AC2: Each other line of `## Decisions` says that it is not a behaviour rule. Without this mark, `cstack` could not tell a behaviour rule that forgot its reference from a decision of another kind.
- AC3: `cstack next --done plan` refuses a behaviour rule without a unit or a case. It also refuses a unit or a case that the plan does not have.
- AC4: The template, the `plan` guide and the reader of the plan say the new form.
- AC5: The same ticket removes the sentence of proposals 1 and 3 from the "Test cases" bullet of the `plan` guide.
- AC6: The ticket writes ADR-RLC-A, which records version 3 of the plan format.
- AC (negative): a behaviour rule that names a case that no unit lists is refused.

### US-6: a script runs the wording checks of this repository on a draft

As the person who runs `resolve-issue` on this repository, I want a script that runs the wording checks of the test suite on a draft text, so that a plan can check its exact words before I approve it.

Some tests of this repository read the words of every guide, every agent prompt or every plan. In the runs of #103 and #107, the plan fixed a sentence that one of these tests refused, and the problem showed only at build time. The runs of #31, #91 and #93 fell into the same trap. The shipped `cstack` cannot run these tests, because they belong to this repository.

- AC1: The script takes the path of a draft file and the place where the text will go. It runs four checks on it: the scan of command mentions, the refusal of values that the settings own, the rule against starting Orca workers, and the allowed names of a sample home folder.
- AC2: It reuses the code of the tests, so that the script and the tests cannot disagree.
- AC3: It prints each problem with its line, and it exits with a code other than 0 when it finds one.
- AC4: The paragraph of `CLAUDE.md` that lists these tests names the script instead.
- AC5: The script does not ship in the `cstack` package.
- AC (negative): a draft that names a value owned by the settings is refused by the script, as the test refuses it.

### US-7: the independent reviewer submits its report and its test run through cstack

As the person who runs `resolve-issue`, I want the independent reviewer to save its report and a whole test run through `cstack`, so that the executor can read them even when the message of the reviewer goes astray.

In the runs of #104 and #134, the independent reviewer ended its turn while its tests still ran. Its report then reached the main conversation instead of the executor, which had to be resumed. It happened three times in #134. `cstack` cannot see the sub-agents of the harness, but it can keep what they submit.

- AC1: A `cstack` command saves the report of the independent reviewer, and a passing run of the whole test suite on the current commit.
- AC2: The close of the independent-review phase requires both.
- AC3: The executor reads the saved report when the message of the reviewer did not reach it.
- AC4: The same ticket removes the sentence of proposal 6 from step 6 of the prompt of the reviewer.
- AC5: The ticket writes ADR-RLC-B, which records how the reviewer hands its result to the run.
- AC (negative): a test run made before the last commit of code does not count.
- AC: a repository whose settings have no `testCommands` closes the phase with the report alone. The user decided this on 2026-12-09.

### US-8: the subjects of the commits of the branch match a pattern from the settings

As the reviewer of a run, I want `cstack publish` to check the subject of every commit of the branch against a pattern from the settings, so that a fix made after a review keeps its scope.

In the runs of #90, #100 and #118, the fix commits made after the review lost their scope. A check of the commit messages of the plan would miss them, because the executor writes those commits by hand. A check of the commits of the branch catches them. `CLAUDE.md` asks for a scope since the digest of 2026-12-04.

- AC1: `.cstack/settings.json` gets an optional key that holds the pattern of a commit subject.
- AC2: Before its push, `cstack publish` refuses when a commit of the branch has a subject that does not match. The message names each commit and its subject.
- AC3: Without the key, nothing is checked.
- AC4: Merge commits are not checked.
- AC5: The settings of this repository get a pattern that requires a scope for every type except `docs` and `chore`.
- AC6: A refused subject leads to a needs-decision report to the user. The hook of #146 refuses `git commit --amend` during a run, and rewriting history is not the job of an agent.
- AC (negative): a commit `fix: ...` without a scope, made after the review, blocks the push in this repository.

### US-9: the update-branch phase cannot close while the plan names a commit that is gone

As the reviewer of a run, I want `cstack next --done update-branch` to refuse while the plan file names a commit that is not on the branch, so that the logs of the plan point at commits that exist.

The default `integration` setting is `rebase`. A rebase gives the commits of the branch new hashes. In the runs of #65 and #66, the "Review log" and the "Hand-off log" then named commits that were no longer on the branch.

- AC1: `cstack next --done update-branch` reads the commit hashes in the "Review log" and the "Hand-off log".
- AC2: It refuses when a hash names no commit that can be reached from `HEAD` or from the target branch. The message names each hash and says to replace it with the new one.
- AC3: The `update-branch` guide says, in one sentence, to update the hashes after a rebase.
- AC (negative): a hash of a commit that the rebase replaced is refused. A hash of a commit on the target branch is accepted.
- AC (publish): on 2026-12-09 the user decided that `cstack publish` runs the same check, with the same messages, after its own update of the branch and its tests and before the push. A rebase that comes after the update-branch phase can also make a hash gone, and the push is the last moment to catch it.
- Built: the check reaches git through the function field `commitOnBranch` of `PhaseContext`, bound to the repository root and the target branch as `fileOnTarget` is, and not through a plain root. The ticket that follows adds its own lazy field the same way.

### US-10: an Orca worker sends each stop to the coordinator

As a user who runs several tickets at once, I want an Orca worker to send each stop of its run to the coordinator, so that I answer every ticket in one place, with dialogs.

An Orca worker is a session that Orca runs for one ticket, next to a main session called the coordinator. A stop is a point where the run waits for the user. The trials of #144 and #147 sent six stops through the coordinator, and no answer was lost.

- AC1: The guide `cstack guide coordinator-questions` holds the rules of the relay: the shape of the message, the fixed text for the coordinator, and the rules for the reply.
- AC2: The guides `questions`, `plan` and `dependencies` send an Orca worker to that guide, and never let it use the question tool itself.
- AC3: A reply counts as the user's answer only when it quotes the user's choice. At the approval gate, only a quoted option that approves counts as approval.
- AC4: Orca's automatic message that the coordinator stopped without answering is not the user's answer.
- AC5 (#190): An answer to a question that can wait, which reaches the worker after the retrospective commit, makes no commit. The worker tells the coordinator that the answer came too late, and the coordinator keeps it for a follow-up ticket. Orca's automatic message outside a stop stops nothing: the worker sends nothing and goes on.
- AC6 (#196): An answer to a question that can wait, which reaches the worker before the retrospective commit, moves that question to the heading of the answered questions in the drafted pull request body. The worker removes the heading of the open questions when no question stays open.
- AC (negative): a guide that lets any message of the coordinator count as approval makes a guide test fail.

## 5. Scope

**In scope:**

1. The close of the questions phase refuses an open blocking question (US-1).
2. `cstack audit` and `cstack measure` read only the session folders of the run (US-2).
3. The close of the ready phase refuses an empty "Hand-off log" or its placeholder (US-3).
4. The publish phase posts the comments that need the pull request link, and the audit counts them (US-4).
5. Version 3 of the plan format, and the check at the close of the plan that each behaviour rule names its unit and its case (US-5).
6. A script that runs the wording checks of this repository on a draft (US-6).
7. A command that saves the report and the test run of the independent reviewer, and a close that requires both (US-7).
8. A check of the commit subjects of the branch before the push (US-8).
9. The close of the update-branch phase refuses a commit hash that is gone (US-9).
10. The guides send each stop of an Orca worker to the coordinator, and a new guide holds the rules (US-10).
11. The removal of the three temporary texts of the digest, each with its ticket (US-5, US-6 and US-7).
12. The README, `cstack/src/manifest.ts`, the guides and the template say all of this.

**Out of scope:**

1. The proposals of the digest that stayed sentences in the guides and prompts, because no command can check them. They are proposals 2, 4, 5, 7, 8 and 12.
2. The subjects of the "Watching" section of the digest. One example is the advisor that writes `<` and `>` as `&lt;` and `&gt;`. Another is the second `cstack unit commit` of a unit that reuses the same commit message.
3. Any hook. Epic #137 adds the hook of the plugin, and this project adds no rule to it.
4. Any change to the skills `design-project` and `create-tickets`, and to the frozen `skills/` folder at the top of this repository.
5. A change of the models of the roles. The user kept them on 2026-12-05.
6. A per-path rule for the commit subjects. US-8 checks one pattern only. Decision 8 of section 9 explains its limit.
7. Shipping the script of US-6. It serves only this repository.

## 6. Milestones and sequencing

The milestones use the letter C. Each milestone is a wave of tickets that can start at the same time, once their blockers are merged.

**C1 Checks that start now.** US-2 (#161) and US-6 (#162). No open ticket of epic #137 changes their files, so they can start at once. US-2 should ship before the retrospective of #140, so that the audit of that run reads only its own files.

**C2 Checks after the guards.** US-1 (#163), US-3 (#164), US-9 (#165), US-7 (#166), US-8 (#167) and US-4 (#168). Each one changes a file that an open ticket of epic #137 also changes, so it waits for that ticket. The files are `cstack/src/phases.ts` and `cstack/src/commands/next.ts` (#142 and #147), `cstack/src/commands/publish.ts` and the `publish` guide (#144), the prompt `pr-reviewer.md` (#146) and `cstack/src/manifest.ts` (#143, #144 and #145). The "Blocked by" line of each ticket says exactly which tickets it waits for. Four tickets of C2 change the list of phases in `cstack/src/phases.ts`, so they run one after another: #163, #164, #165, then #166. Two tickets change `cstack/src/commands/publish.ts`, so #168 waits for #167.

**C3 Plan format version 3.** US-5 (#169). It waits for #148, so that #148 measures only the guards of epic #137.

## 7. Where things are today and technical context

**The phases and their checks.** `cstack/src/phases.ts` lists the phases in `PHASES` (lines 108 to 128). A phase can have a start check and a done check. A check returns the list of what is missing, and an empty list means it passes (`PhaseCheck`, line 33). `filled()` (lines 47 to 52) checks that sections are filled. A section counts as filled when it holds a line that is not empty, not a comment and not a placeholder (`cstack/src/plan/read.ts`, lines 773 to 782). A placeholder is a line that starts with `<` and ends with `>` (`isPlaceholder`, line 184).

**How a phase closes.** `cstack/src/commands/next.ts` joins the start check, the done check and, for the plan, the check of the facts (line 159). The check of the facts needs the root of the repository, which `PhaseContext` does not carry. A WHY comment at line 158 says so. A check that reads git, such as the one of US-9, needs the same path or a root in `PhaseContext`.

**The questions phase (US-1).** Its done check is `filled("Blocking questions")` (line 112). `noOpenQuestion` (lines 71 and 72) is the start check of the plan phase (line 113). `planDone` already runs `noOpenQuestion` (line 76). The `questions` guide says that the plan refuses an open answer (`cstack/guides/resolve-issue/questions.md`, line 84), and it asks to close the phase only when every answer is in (line 94).

**The session files (US-2).** `findRunFiles()` in `cstack/src/measure/sessions.ts` (lines 69 to 131) builds `<home>/.claude/projects` (line 78). It then reads every folder there (lines 95 to 99) and every `.jsonl` file in each one. It keeps a session when one of its working folders belongs to the run. `cstack audit` calls it (`cstack/src/commands/audit.ts`, line 110), with `--home` or the home folder of the user. `measureSessions()` calls it for `cstack measure` (`sessions.ts`, line 141). `cstack/test/measure.test.ts`, `cstack/test/measure-worktrees.test.ts` and `cstack/test/audit.test.ts` build fake project folders and check which sessions count.

**The ready phase (US-3).** Its done check is `filled("Pull request", "Executor notes")` (`phases.ts`, line 123). The template holds the placeholder of the "Hand-off log" at line 124 (`cstack/skills/resolve-issue/templates/plan.md`). The `ready` guide lists what the close needs (`cstack/guides/resolve-issue/ready.md`, line 23). `filled()` ignores a placeholder, so today a section with only the placeholder counts as empty, and a section with the placeholder and an entry counts as filled.

**The comments and the publish phase (US-4).** The phases run in this order: `update-branch`, `document`, `briefing`, `after-build-questions`, `ready`, `retro`, `publish`. The `document` guide posts the ticket comments with `cstack tracker comment` (`cstack/guides/resolve-issue/document.md`, lines 1 to 8 and 12). The `publish` guide already adds the pull request link to the decision records of a documentation tool, after exit code 0 (`cstack/guides/resolve-issue/publish.md`, step 2). The audit reads the "mandatory steps" block at the top of each guide. Its conditions, such as `each-dependent-ticket` and `big-decision`, are in `cstack/src/audit/conditions.ts` and in `kindOf()` of `cstack/src/audit/evaluate.ts` (lines 99 to 110). Epic #137 makes its hook refuse every write of an agent into `.git/cstack/` (#147). So only a `cstack` command can keep a waiting comment in the run folder.

**The plan format (US-5).** `PLAN_FORMAT` is `cstack-plan/2` (`cstack/src/plan/read.ts`, line 1). ADR-RQG-B records version 2. The sections of the plan are a fixed list (`SECTION_NAMES`, lines 21 to 41), and `## Decisions` holds free lines today. The close of the plan runs `planDone` (`phases.ts`, lines 74 to 82), with `changeProblems` and `uncoveredCriteria` from `cstack/src/plan/approval.ts`. The sentence that US-5 removes is in the "Test cases" bullet of `cstack/guides/resolve-issue/plan.md` (line 35). It reads: "Give each behaviour rule of `## Decisions` its own named case, and write in the rule which unit builds it." When version 2 replaced version 1, ticket #98 made `cstack` refuse the older format for a run, while `cstack audit` and `cstack measure` still read it.

**The wording tests (US-6).** `cstack/test/manifest.test.ts` scans the mentions of commands. `cstack/test/guides/settings-applied.test.ts` refuses values that the settings own. `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a text that starts Orca workers. `cstack/test/fixtures-public.test.ts` allows only the names `user`, `someone` and `runner` for a sample home folder in `docs/plans/` and `docs/retros/`. The paragraph that US-6 changes is in `CLAUDE.md`, section "Commands". It also names `skill-size.test.ts` and `e2e/chain.ts`. The package ships only `dist`, `skills` and `guides` (`cstack/package.json`, lines 6 to 10).

**The independent review (US-7).** The `independent-review` guide launches `resolve-issue:pr-reviewer` when the review agent is `claude`, and another agent only through a launcher of the harness (`cstack/guides/resolve-issue/independent-review.md`, lines 20 to 23). After the review, the executor writes a "Review log" line that starts with `Independent review:`. `independentReviewLogged` (`phases.ts`, lines 62 to 69) requires it. `cstack report submit <kind>` saves the reports of the executor only. `checkReport()` refuses any kind outside `EXECUTOR_KINDS` (`cstack/src/report/reports.ts`, lines 10 and 100 to 103). The sentence that US-7 removes is step 6 of `cstack/skills/resolve-issue/agents/pr-reviewer.md` (line 25): "in the foreground, and wait for its result before you end your turn".

**The commit subjects (US-8).** `brokenRules()` in `cstack/src/commands/publish.ts` (line 66) lists every reason to refuse before the push. The settings keys are typed in `cstack/src/settings.ts` (lines 39 to 44), with their defaults at lines 57 to 64. In this repository, the plan files are committed with subjects such as `docs: record the build of #150`, and code commits use scopes such as `fix(cli): ...` and `feat(skill): ...`.

**The update of the branch (US-9).** The update-branch phase has no done check (`phases.ts`, line 117). Its guide is `cstack/guides/resolve-issue/update-branch.md`. The default of `integration` is `rebase` (`cstack/src/settings.ts`, line 57). The `independent-review` guide asks the executor to list each fix of the reviewer with its commit (line 32).

**The end-to-end tests.** `cstack/test/e2e/` simulates whole runs that close every phase. A new done check makes them fail until their simulated plans meet it, so each ticket that adds a check updates them.

**The tests that read the words of the guides.** `manifest.test.ts`, `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts`, `skill-size.test.ts` and `e2e/chain.ts` read every guide and prompt. A ticket that changes a guide or a prompt runs them on its new sentences before its plan fixes the words.

**Upstream dependencies.** Epic #137 goes first. US-5 waits for #148. The tickets of C2 wait for the tickets of #137 that change the same files.

## 8. Design briefs

No design surface. This project changes a command-line tool, the prose of a skill and a test script.

## 9. Open questions and ADR candidates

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

The settings of this repository do not hold `commitSubjectPattern` yet. `cstack` 0.5.0 refuses a settings key that it does not know, so a follow-up ticket turns the key on after the release that ships it (#167).

**Open questions.** Each question has a default that applies if nobody decides.

1. How does the audit find the project folders of a run (US-2)? By default, it computes the folder name that Claude Code gives to each worktree of the run and to each path of the plan. It tries both the path and its resolved form, because on macOS `/var` is a link to `/private/var`. The ticket checks the naming rule of Claude Code on real folders before it relies on it.
   - **Answer (2026-12-07, ticket #161).** The default applies. The ticket checked the rule on the Claude Code program and on the project folders of one machine, and the user confirmed it. The search opens only a folder whose name equals one of the computed names or starts with one of them followed by `-`. Claude Code also has an override that names the folder another way in some modes, and nobody found which modes. In such a run the audit fails and names the folders it looked for. The pull request of #161 carries the code.
2. Which form does a behaviour rule take in version 3 of the plan format (US-5)? By default, the ticket chooses between a fixed ending of the line in `## Decisions` and a new line of the unit. ADR-RLC-A records the choice.
   - **Answer (2026-12-11, ticket #169).** A fixed ending of the line. A behaviour rule ends with `Built by Unit <n>: <the case>`, and every other line ends with `Not a behaviour rule.` The user chose it.
3. Which wording checks does the script run (US-6)? By default, it runs the four checks that the digest names. `CLAUDE.md` then names the script, and it still names `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover.
4. When does a test run of the reviewer count as made on the current commit (US-7)? By default, it counts when no file other than the plan file changed since the commit it ran on, because the executor commits the plan file after the review. Answered by #166: it counts on exactly that rule.
5. Does the command of US-7 serve a reviewer that is not Claude? By default, yes. The guide gives the same command to every reviewer. Answered by #166: yes.

**ADR candidates.** The ticket that implements each one creates it.

- ADR-RLC-A records version 3 of the plan format, and how a behaviour rule names its unit and its case. The options are a fixed ending of the line in `## Decisions`, a new line of the unit, or a new section. Its status is "created", in [ADR-RLC-A](../decisions/ADR-RLC-A-plan-format-version-3.md), by #169.
- ADR-RLC-B records how the independent reviewer hands its result to the run. The options are today's message only, a saved report, or a saved report with a test run that `cstack` makes. Its status is "accepted", and #166 created it in `docs/decisions/ADR-RLC-B-how-the-reviewer-hands-its-result.md`.
- ADR-RLC-C records where a comment that needs the pull request link waits, and who posts it. The options are a line of the "Documentation" section, a file that a `cstack` command keeps in the run folder, or the notes of the executor. Decision 12 chose the file in the run folder. Its status is "created", in [ADR-RLC-C](../decisions/ADR-RLC-C-where-a-comment-waits-for-the-pull-request.md), by #168.

## 10. Challenged choices

1. **US-9 rests on thin evidence.** The agent pointed out that two runs of the same week reported it, both before version 0.4.0, and none since. The user kept it, because `rebase` is the default and the problem will come back. The check stays narrow, so that a hash of the target branch never refuses the close by mistake.
2. **US-4 adds a capability, not a check.** The agent pointed out that two runs reported it, and that the guides are already long. The user kept it, with two sentences of guide at most. The plan format stays at version 2 until #148, so the ticket must keep the waiting comment outside a new section of the plan.
3. **US-1 and US-3 wait for milestone V3 of epic #137.** The agent pointed out that each of them adds one line to `cstack/src/phases.ts`, and that #147 changes the same file at the end of V3. The user kept the rule that a ticket waits for any open ticket of #137 that changes the same file.
4. **US-6 serves only this repository.** The agent asked whether it belongs here. The user kept it, because the runs that trip on these tests are the runs of this repository, and its aim is the same: a check instead of a sentence.
5. **The lessons that stayed sentences.** Eight lessons of the digest became short sentences in the guides and prompts, because no command can check them. They are out of scope here.

## 11. Glossary

- **Close of a phase.** The moment when an agent runs `cstack next --done <phase>`. `cstack` runs the done check of the phase first, and it refuses to close the phase when something is missing.
- **Done check.** The check that `cstack` runs at the close of a phase. It returns the list of what is missing.
- **Start check.** The check that `cstack` runs before a phase starts.
- **Blocking question.** A question under `## Blocking questions` of the plan file that needs the user's answer before the plan. Its answer counts as open until it holds a real date in the form YYYY-MM-DD, and the guides ask for `open` until the user answers.
- **Placeholder.** A line of the template between `<` and `>` that tells the agent what to write. The agent replaces it.
- **Hand-off log.** The section of the plan file where the executor writes a dated entry at the end of each of its runs.
- **Independent reviewer.** The reviewer that reads the finished branch without having seen the run, in the independent-review phase.
- **Project folder.** The folder under `~/.claude/projects/` where Claude Code keeps the session files of one working folder.
- **Session file.** The transcript of one session of Claude Code, as a `.jsonl` file.
- **Commit subject.** The first line of a commit message.
- **Scope.** The word in parentheses after the type of a commit subject, as `cli` in `fix(cli): ...`. In this repository, it is the layer label.
- **Behaviour rule.** A line of `## Decisions` that says how the code must behave, as opposed to a line that records a choice of process.
- **Wording check.** A test of this repository that reads the words of every guide, prompt or plan, and refuses some of them.
- **Temporary text.** A sentence that the digest of 2026-12-04 added to a guide, a prompt or `CLAUDE.md` until a check of this project replaces it.
- **Waiting comment.** A ticket comment that the `document` phase prepares, and that the publish phase posts once the pull request exists.
