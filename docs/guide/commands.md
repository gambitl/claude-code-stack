# The commands

This page describes each command of `cstack`. During a run of `resolve-issue`, Claude runs these commands itself, so you rarely type one. Run `cstack` with no argument to see how to call each command. A wrong option or a wrong argument makes a command exit with code 2.

Some parts of this page describe version 0.9.0, which is not released yet. Each of them says so.

## `cstack doctor`

`cstack doctor` checks that your Mac has everything that `cstack` needs. It prints one line for each requirement, and it tells you how to install what is missing. The [Requirements](../../README.md#requirements) of the README list these items.

## `cstack skills install`

`cstack skills install` copies the skills that this version of `cstack` ships into `~/.claude/skills`. Run it after each install or update of `cstack`, then start a new Claude Code session.

Each skill that `cstack` installs holds a file named `.cstack-managed`. This file tells `cstack` that it owns the folder. When a folder of the same name has no such file, `cstack` skips it and leaves it as it is. To let `cstack` take it over, run `cstack skills install --adopt <name>`.

Before `cstack` replaces, removes or adopts a folder, it saves the old folder in `~/.claude/skill-backups/<date-time>/<name>`. This place is outside the skills folder, so Claude Code does not load the backups.

The command also looks at your Claude Code settings for the permission rule `Bash(cstack *)`. This rule lets Claude run any `cstack` command without asking you each time. When the rule is missing, `cstack` prints the rule and the path of the settings file. To add the rule, run `cstack skills install --add-permission`. Before it changes the settings file, `cstack` keeps a copy of the old file next to it.

The rule covers only `cstack` commands. When no client can reach your tracker, Claude writes to the tracker with its own connection. The client is `gh` for GitHub, `glab` for GitLab, and Orca for Jira and Linear. The permission rule does not cover that connection, so Claude may ask you first.

## `cstack guide <phase>`

`cstack guide <phase>` prints the guide of one phase of a skill, at the version of `cstack` that you installed. A guide is the page of instructions that Claude follows during one phase. The skill is `resolve-issue` unless you add `--skill <name>`. The command also prints the guide `coordinator-questions`, which is not a phase. That guide tells an Orca worker how to send a question to the session that coordinates it.

## `cstack next`

`cstack next` prints the guide of the next phase of your run, and it records that this phase started. A run has four phases: understand, check, build and deliver.

Start a run with `cstack next --run '<key>'`, where `<key>` is the ticket key. The command keeps its records in the git folder of the repository. Add `--done <phase>` to record that a phase is finished. Add `--phase <phase>` to choose the phase yourself. Add `--new` to leave the current run of the worktree.

Above each guide, the command prints the settings of the repository from `.cstack/settings.json`. It marks each value that comes from the default. When that file is invalid, it prints the reason and exits with code 3, and it prints no guide.

The call `--done check` refuses until three things are true.

- The run has a stored page, and the facts that the page quotes hold.
- The CTO advisor gave the verdict `go` before the code. A verdict `stop` whose question has an answer counts too.
- The run is on a branch of its own, which is neither the target branch nor the default branch.

When the call passes, it records the branch and the target branch. The target branch is the default branch of the repository, unless you give `--target <branch>`.

The build phase starts only after the check phase. It also waits until the hook has left its trace, as [The guards of a run](guards.md) explains.

The call `--done build` refuses until the independent reviewer has a saved report with a passing test run on the current code. It also refuses while a question waits for your answer.

You never close the deliver phase by hand. `cstack publish` records its end when it pushes the branch and exits with 0. In a repository with no forge, `cstack publish --checks-only` records it instead.

## `cstack page save <file>`

`cstack page save <file>` checks the page of the run and the visuals that it names, then stores them in the run folder. The page is a short markdown file that tells what the run builds and why.

Write the draft in a folder of its own, outside the worktree, and put each visual next to it. A visual is an SVG file or a small HTML file. The page names it with a line `![<title>](<file name>)`.

The command refuses a badly written page, and it lists each problem with its line. It also refuses a visual that is missing or that is not a regular file. A new save replaces the page and its visuals. It removes a stored visual that the new page no longer names.

The command finds its run with `--run <name>`. Without that option, it takes the current run of the worktree.

## `cstack page html`

`cstack page html` lays out the stored page of the run as one HTML file, and it prints the path of that file. Open the file in your browser.

The file shows the visuals of the page and the state of the run. For example, it shows a question that waits for your answer, or the decisions that the agents took alone. It escapes every text, runs no script and needs no network.

The command exits with 1 when the run has no stored page yet. Store one first with `cstack page save <file>`. The command finds its run with `--run <name>`, or it takes the current run of the worktree.

## `cstack report submit <kind>`

`cstack report submit <kind>` reads the text of a report on standard input. Each kind records something different.

The kind `independent-review` is for the independent reviewer. The command saves the report, then runs the whole test suite with the command `all` of the settings. It saves the result and prints the path of the saved file. It exits with 1 when the tests fail or run for nine minutes.

Six more kinds write a record into `state.json`, the run state. The run state is the file that holds the verdicts, the questions and your answers.

- `go`, `stop` and `send-back` record a verdict of the CTO advisor. Each needs `--moment before-code` or `--moment after-build`.
- `stop` also needs `--topic <topic>`. It opens a question that waits for your answer, and the report text is that question.
- `question` opens a question that comes from no verdict. It needs `--topic <topic>`.
- `answer` records your answer to the oldest question that waits. It exits with 1 when no question waits.
- `no-new-behaviour` records that the ticket adds no new behaviour, with the report text as its reason. A second one exits with 1.

The topics are `architecture`, `shared-structure`, `complexity`, `security`, `blocked` and `advisor-failed`. The topic `advisor-failed` goes only with `question`, after the CTO advisor failed.

Each of these six kinds needs a text that is not empty. A wrong kind, moment or topic exits with 2 and writes nothing.

## `cstack publish`

`cstack publish` publishes the branch of the run with one push. The branch and the target branch come from the run state. The title and the body of the pull request come from the part `## Pull request` of the page that `cstack page save` stored.

### What it does, in order

1. When the branch is not on the remote yet, it brings the branch up to date with its target branch. Then it runs the whole test suite.
2. It checks the new tests, then the old tests. Both checks run at every push.
3. From 0.9.0, it commits a copy of the page of the run into `docs/plans/`. The section "The copy of the page" below explains it.
4. It pushes once.
5. It opens the pull request with `gh`, or the merge request with `glab`.
6. It waits for the checks of the pushed commit.
7. Once the checks are green, it posts each comment that waits for the link of the pull request.

The command also runs the integration and end-to-end tests, and checks the commit subjects, when the settings ask for it. [The settings file](settings.md) explains both.

### When it refuses to publish

`cstack publish` refuses to publish, with exit code 1, in these cases. It lists every broken rule, and it pushes nothing.

- The build phase of the run is still open. Close it first with `cstack next --done build`. This rule arrives with 0.9.0.
- A question waits for your answer.
- The run has no saved report of the independent reviewer.
- A line "no new behaviour" was recorded after that report.
- The target branch does not exist.
- The page is missing, or it still holds `not yet`.
- A marker of the run is left, and its files may not be back. The section about `cstack marker fix` below explains markers.

It also refuses to push when a commit of the push holds the path of your home folder. The same goes for a commit message, and for the title or the body of the pull request.

### The check of the new tests

This check proves that the branch changes behaviour. It lists the test files that the branch added or changed. Then it puts back the old version of every other file that the branch added, changed or deleted, which gives the old code. It runs each listed test file once on that old code, with the variable `CI` set to `true`.

A new test must fail on the old code. A case counts as a failure when it fails with an assertion. It also counts when it fails with another error, such as a missing function.

The check lists every passing case of a new test file. For a changed test file, it lists only the passing cases whose title is not in the old version of the file. It gives one count for the others.

It refuses the push, with exit code 1, when no case fails. It also refuses the push when the branch adds or changes no test file.

A ticket that adds no behaviour can say so with `cstack report submit no-new-behaviour`. That command records the line "no new behaviour" and its reason in the run state. With that line, the check does not run, and the summary gives the reason.

When the settings have no `testCommands`, the check does not run, and `cstack publish` says so. It exits with 3 when a new test must run and the settings declare no test report per case.

### The check of the old tests

This check proves that your branch did not break an old test. An old test is a test file that already exists on the target branch. For each such file that your branch changed or deleted, `cstack publish` runs the version of the file from the target branch against your new code. It runs only these files, never the whole test suite.

When your branch changes a snapshot, such as `test/__snapshots__/a.test.ts.snap`, the check runs the test file that owns it. Here that file is `test/a.test.ts`, and it runs with the old snapshot back. That run gets the variable `CI` set to `true`, so the test runner cannot write the snapshot.

A fixture that changed without its test file is not checked. The reason is that nothing ties a fixture to the test that reads it. When no old test file changed, the check prints that there was nothing to check, and `cstack publish` goes on.

A case of an old test that fails on the new code never stops the push. It is information. The summary and the pull request list it, and it needs no declaration. A file with a failing case runs once more. A case that fails in one run and passes in the other is an unstable case, and `cstack publish` lists it.

The check needs the test report per case of your settings. It exits with 3 when an old test needs checking and the settings declare no such report.

### Exit codes of the checks

- Exit code 5 means that a test file wrote no report, or that a test file is not back in place after a check. In the second case, `cstack publish` keeps a marker, and the next call refuses until the files are back. Run `cstack marker fix` to put them back.
- Exit code 1 also comes when `HEAD` moves while a check runs.

### The section of the checks in the pull request

Both checks save their result in `publish.json`, in the run folder. `cstack publish` prints the lines of both results. At every push, it writes a section about the checks into the body of the pull request.

When it creates the pull request, the body is the text of the part `## Pull request` of the page. A blank line follows, and then the section of the checks between two hidden HTML comments.

When the pull request already exists, `cstack publish` replaces only the text between the two comments. When the comments are missing, it adds the section at the end. It leaves the rest of the body as it is. When this edit fails after the push, the push stays. `cstack publish` then exits with 5 and says that the section is out of date. The next push tries again.

### The copy of the page (from 0.9.0)

Once every check has passed, and just before the push, `cstack publish` keeps a copy of the page of the run. It builds the HTML file as `cstack page html` does, but without the link of the pull request. It writes the file to `docs/plans/<date>-<ticket id>-<slug>.html`. It commits the file in a `docs` commit, only when the content changed. Then it prints the path of the copy.

The copy keeps the safety rules of the HTML file. Before it writes anything, `cstack publish` refuses a run whose page holds the path of your home folder. It reads the page, each of its visuals and the reason of the line "no new behaviour". The message names each line that holds such a path. With the setting `strictHomePaths`, it also refuses every other home folder. [The settings file](settings.md#stricthomepaths-from-090) explains that setting.

`cstack publish` also refuses a `commitSubjectPattern` that rejects the subject of the commit of the copy.

### Comments after the checks

Some comments on the tickets need the link of the pull request, which does not exist before the push. Claude saves them with `cstack tracker comment --after-publish`. Once the checks are green, `cstack publish` posts each of them. It replaces every `{pull-request}` with the link of the pull request.

It posts each comment once, and it prints one line for each post. It exits with 5 when a post fails. The pull request stays open, and the next `cstack publish` posts the comments that are left. When the checks fail, it posts nothing, and it names the waiting comments in its error output.

### Run the checks only

Add `--checks-only` to run the two checks of the tests and stop. With this option, the command never looks for the forge and never runs the whole suite. It never pushes, and it never reads or changes a pull request. It exits with 0 when both checks would let the push go. From 0.9.0, it still commits the copy of the page, and it pushes nothing.

The option ends the deliver phase only when `origin` has no host. In a repository with a forge, the later push ends it. A run with no forge, such as a run in a sandbox, uses this option.

## `cstack marker fix`

The checks of `cstack publish` put back old versions of some files for a moment. They keep a marker folder while they do it. A leftover marker is a marker that stays because the check could not put the files back, for example because it was killed. A run of `cstack` 0.6.0 can also leave one.

`cstack marker fix` puts back the files of each leftover marker of the run, then removes the marker. It waits for the commit lock, so it never touches the marker of a check that still runs. It first takes the patch off the files with `git apply -R`, which keeps every other change.

When the patch does not come off, it puts a file back from the copy in the marker. It does this only when the file is exactly as `cstack` left it. Otherwise it changes no file, keeps the marker, names the files and exits with 1.

It refuses a marker of another worktree that still exists. It removes the marker of a worktree that no longer exists, once the process of that marker has ended. When the run has no leftover marker, it prints one line and exits with 0.

While a marker is left, `cstack next` and `cstack report submit` only warn. They print the marker message, never remove the marker, and go on. `cstack measure` warns too, with one fixed sentence, and goes on. `cstack doctor`, `guide`, `skills install`, `--version` and the `tracker` commands print nothing about markers.

## `cstack measure --run <name>`

`cstack measure --run <name>` tells you how many tokens and how much time one run of `resolve-issue` used. A token is the unit in which Claude counts the text that it reads and writes. The command reads the run state and the session records that Claude Code keeps on your computer. It prints numbers only.

`cstack measure` no longer reads a plan file. Measure a run of `cstack` 0.7.0 or older with `cstack` 0.7.0.

### How to run it

Run it from the repository of the run, and always give the run with `--run <name>`. The command never falls back to the current run of the worktree. Add `--home <folder>` when your session records are not under your home folder.

Run the command before you remove the folder of the run, and before a squash merge, because both erase what the command reads. Run it after the session has ended. Anything said later in a session that counts adds to the totals.

### What it prints

The command prints one line per number, in this order.

1. The number of main sessions, and the number of helper transcripts.
2. The four kinds of tokens: input, cache creation input, cache read input and output.
3. The same four kinds again, for each Claude model.
4. The minutes from the end of the check phase to the end of the deliver phase, without the waits.
5. The line `stops`, which counts the questions of the run.
6. The number of skipped lines and of unreadable files.

The minutes start when the check phase ends, and they stop when the deliver phase ends. Each question waits from the moment the run asked it to the moment you answered it. A question with no answer waits until the end of the deliver phase. The command takes these waits out of the minutes, so the minutes do not count the time that the run waited for you. Waits that overlap count once. The `stops` line counts every question of the run, answered or not, whatever its moment.

The minutes are missing when the check phase never ended. They are also missing when the deliver phase never ended, or ended before the check phase. The command then prints every other number and the `stops` line. It exits with 1, with one sentence that says what is missing.

### Which sessions count

The command finds the sessions in two steps. First, it sets a window of time. The window starts at the earliest phase time in the run state. It ends when the deliver phase ends, or now when that phase has not ended.

Then it opens only the project folders of the run under `~/.claude/projects`, never the folders of your other projects. Claude Code names a project folder after the working folder of its sessions. It turns every character other than a letter or a digit into `-`. The command computes that name for the one worktree whose sessions count. It opens a folder whose name is that name, or starts with that name followed by `-`. So it also opens a sibling folder whose name starts the same way, such as `repo-old` next to `repo`. It then drops the sessions of that folder. A session that started outside the repository and then moved into it is not found.

Only the sessions of one worktree count. When the run state holds the branch of the run, and a worktree is on that branch, the command counts the sessions of that worktree. Otherwise it counts the sessions of the folder where you call it.

When the run state holds a branch but no worktree is on it, the command warns on standard error. It does the same when the folder of that worktree is gone. The warning is one fixed sentence that holds no path, and the command goes on.

A session in any other worktree of the repository never counts, even when that worktree is inside the repository folder. The command counts every session whose working folder is the worktree, or a folder inside it, and that was active during the window. It also counts all the helpers of those sessions. It counts each answer of the model once.

When it finds no main session, it says so in one fixed sentence that names no folder, and it exits with 1. The command asks `git worktree list` for the worktrees, so it exits with 1 when git cannot list them.

The command warns on standard error when a temporary patch of the run did not finish. It prints one fixed sentence that holds no path. It never removes the marker, and it goes on. Run `cstack marker fix` with the same `--run` to put the files back.

### Exit codes

- Exit code 0 means that every number is complete.
- Exit code 1 means that the run could not be found or read, or that the minutes are missing, or that the numbers may be incomplete. The reason is printed on standard error.
- Exit code 2 means that the command line is wrong.

## `cstack hook pre-tool-use`

`cstack hook pre-tool-use` is the command that the hook of the plugin runs before each tool call. You never call it yourself. It reads the hook input from standard input.

It prints nothing and exits with 0 when no run is in progress, or when every rule allows the call. It prints a JSON answer of "deny" or "ask" when a rule refuses the call, or wants you to look at it. It takes no option, and it exits with 2 when you give it one. [The guards of a run](guards.md) describes its rules.

## `cstack tracker`

The `tracker` commands read and write tickets. They go through `gh` on GitHub and through `glab` on GitLab. On Jira and Linear, they go through Orca when Orca is connected to that tracker.

- `cstack tracker read '<key>'` prints one ticket as JSON.
- `cstack tracker list --milestone <name>` prints the tickets of a milestone as JSON.
- `cstack tracker list --epic '<key>'` prints the tickets of an epic as JSON.
- `cstack tracker move '<key>' --to "<state name>"` changes the state of a ticket.
- `cstack tracker comment '<key>' --body-file <path>` adds the text of a file as a comment.

### Ticket keys

Write a key in single quotes, such as `'#12'`. The shell reads an unquoted `#` as the start of a comment, and it drops the rest of the line.

On GitHub and GitLab, a key can also be a bare number, such as `12`, or the link of an issue of the origin project. A GitLab link may end in `/-/issues/12` or in `/-/work_items/12`. Put a link in single quotes too, because zsh stops on an unquoted `?`. A link to another project is refused. On Jira and Linear, a key looks like `'ABC-12'`.

### Ready tickets

`cstack tracker list --ready` keeps only the tickets that are ready to start. A ready ticket is open, not in progress, and all of its blockers are finished. The output keeps the same format.

`--ready` leaves out a ticket when it cannot be sure that the ticket is ready. This happens when the state of the ticket is unknown, when its blockers are unknown, or when the state of a blocker is unknown. For each unknown thing, `--ready` prints one line on standard error that names the ticket.

`--ready` does not check whether you already started a worktree for a ticket. To check that, run `orca reference find` yourself.

### Moves

On GitHub and GitLab, a move adds the label of the new state, such as `in progress`. A move needs only the label that it adds. When the label that it would remove does not exist, the move adds the new label and does not fail. When the label that it adds does not exist, the move changes nothing, and its message gives the command that creates the label.

### Comments

The comment file must be inside the repository or in a temporary folder. It must not be empty, and it holds at most 65,536 bytes.

GitLab runs a quick action, such as `/close`, when it finds one at the start of a line of a comment. So check the text before you post it.

Add `--after-publish` when the text needs the link of the pull request, which does not exist yet. The command then posts nothing. It saves the text in the run folder. Write `{pull-request}` where the link goes, and `cstack publish` posts the comment after the push. A run keeps one waiting comment for each ticket. So a second comment for the same ticket replaces the first, until `cstack publish` has posted it. After the post, the same call exits with 1.
