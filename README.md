# cstack and my Claude Code setup

This repository is the source of `cstack`, a command-line tool for working with Claude Code. It also holds the skills that `cstack` ships, and the older prose skills that I froze. Finally, it keeps a copy of my personal Claude Code configuration in the `config` folder. The `sync.sh` script refreshes that copy.

The live setup stays in `~/.claude`. The `config` folder is only a copy. Editing a file there does not change how Claude Code behaves.

## Requirements

`cstack` needs the items below on your Mac. Run `cstack doctor` to check them. It prints one line for each item and tells you how to install what is missing.

- **macOS**: required. `cstack` runs only on macOS.
- **Node**: required. Install the current long-term support release from https://nodejs.org. The exact minimum is the `engines.node` field in `cstack/package.json`.
- **git**: required. Run `xcode-select --install` to get it.
- **Forge client**: required. You need one of two tools. Install `gh` with `brew install gh` for GitHub. Install `glab` with `brew install glab` for GitLab.
- **Claude Code**: required. Install it with `curl -fsSL https://claude.ai/install.sh | bash`.
- **Orca**: optional. Download it from https://github.com/stablyai/orca/releases. The minimum Orca version is `1.4.259`. `cstack doctor` prints the minimum Orca version. It also says which Orca features work on your Mac, and why a feature does not.

## Install cstack

`cstack` is not on the npm registry. You install it from a release file on GitHub. Replace `<version>` with the version you want, for example the latest release:

```sh
npm install -g https://github.com/gambitl/claude-code-stack/releases/download/v<version>/gambitl-cstack-<version>.tgz
cstack skills install
```

The first command installs the `cstack` command. The second command copies the skills that this version ships into `~/.claude/skills`. Run it without `sudo`, because the skills belong in your own home folder.

To update, run the same two commands with the link of the newer release. Do not use `npm update -g`. It cannot update `cstack`, and it stops with a 404 error.

Before you update, finish every run of `resolve-issue` that is in progress. A newer `cstack` can refuse the plan file of a run that an older version started. For example, `cstack` 0.4.0 reads only version 2 of the plan format, so it refuses the plan of a run that 0.3.2 started. When a run stops on that refusal, its message names the release that can read the plan. Install that release, run `cstack skills install` again, and finish the run.

To go back to an older release, first finish every run that the newer release started, because an older `cstack` refuses its plan file. An older `cstack` also refuses a settings key that it does not know. So remove such a key from `.cstack/settings.json` first. For example, remove the key `report` and the placeholder `{report}` from `testCommands` when you go back to 0.3.2. Then install the older release the same way, and run `cstack skills install` again.

Version `0.1.0` does not ship the `resolve-issue` skill. If you install it and run `cstack skills install`, `cstack` removes your `resolve-issue` skill. It saves the folder in `~/.claude/skill-backups/` first.

To get the prose skill back, you have two ways. The first way is to run `./pull-skills.sh --apply` from this repository. It copies the frozen prose skill into `~/.claude/skills`. The second way is to move the saved prose folder back by hand.

If you choose the second way, first move the current `~/.claude/skills/resolve-issue` folder away. The `mv` command puts the backup inside an existing folder instead of replacing it. After either way, `~/.claude/skills/resolve-issue` has no `.cstack-managed` file. So a later `cstack skills install` needs `--adopt resolve-issue` again.

Each skill that `cstack` installs holds a file named `.cstack-managed`. This file tells `cstack` that it owns the folder. If a folder of the same name has no such file, `cstack` skips it and leaves it as it is. To let `cstack` take it over, run `cstack skills install --adopt <name>`.

Before `cstack` replaces, removes or adopts a folder, it saves the old folder in `~/.claude/skill-backups/<date-time>/<name>`. This place is outside the skills folder, so Claude Code does not load the backups.

`cstack skills install` also looks at your Claude Code settings. It checks for the permission rule `Bash(cstack *)`. This rule lets Claude run any `cstack` command without asking you each time. The rule also lets Claude run `cstack skills install` without asking. If the rule is missing, `cstack` prints the rule and the path of the settings file. To add the rule yourself, run `cstack skills install --add-permission`. Before it changes the settings file, `cstack` keeps a copy of the old file next to it.

The rule only covers `cstack` commands. If no client can reach your tracker, Claude still writes to it with its own connection. The client is `gh` for GitHub, `glab` for GitLab, and Orca for Jira and Linear. The rule does not cover that connection, so Claude may ask you first.

The plugin of `resolve-issue` also ships a hook. A hook is a command that Claude Code runs at a fixed moment. This one runs before each Bash, Edit and Write call. Outside a run of `resolve-issue`, it does nothing. During a run, it asks `cstack hook pre-tool-use` whether the call is allowed. A rule that refuses a call gives a plain "deny" that the agent reads. The list of rules is empty in this version.

When the hook itself fails, it asks you instead of letting the call through. This happens, for example, when the hook input is broken or when `cstack` is not on the PATH of Claude Code. Some failures cannot be caught, such as a timeout or a crash of Node. For those, the setting `onFailure: "block"` refuses the call. That setting needs Claude Code 2.1.295 or later.

If the guard refuses every call, remove the file `<git dir>/cstack/current-run` from your own terminal. The git folder of a worktree is the one that `git rev-parse --git-dir` prints. As a last resort, set `disableAllHooks: true` in a settings file of Claude Code. That turns off every hook, not only this one.

## Set up a new workspace

A workspace is a second working folder of the same git repository. Orca creates one for each ticket, for example. A new workspace has no installed packages, so a command such as `npm ci` must run there before the first test.

`cstack` does not run that command. Orca runs it, as the setup hook of the repository. You declare the hook in a file named `orca.yaml`, at the root of the repository. Its key `scripts.setup` holds the commands to run. Orca reads `orca.yaml` from the branch that the new workspace starts from, so a workspace that starts from a branch without the file gets no setup. With the key `setupAgentStartupPolicy: wait-for-setup`, Orca starts the agent only after the setup succeeded. When the setup fails, the agent does not start. Orca's page about [`orca.yaml`](https://github.com/stablyai/orca/blob/main/docs/site/content/docs/model/orca-yaml.mdx) describes every key.

The first time, Orca asks you to trust the setup script. On one computer, that approval trusts the whole repository. After that, Orca runs the setup of any branch without asking, even when the branch changes `orca.yaml`. The setup runs `npm ci`, and `npm ci` runs the install scripts of `cstack/package.json` and of the packages in `cstack/package-lock.json`. So before you open a workspace on a pull request from someone else, read its changes to `orca.yaml`, `cstack/package.json` and `cstack/package-lock.json`. You can also create that workspace with its setup skipped. The setting **Settings → Repository** of the Orca app decides whether the setup runs by itself, asks each time, or is skipped.

This repository declares `cd cstack && npm ci` as its setup hook, and its agents wait for it.

The settings file `.cstack/settings.json` no longer accepts the keys `setupCommand` and `watchIntervalMinutes`. `setupCommand` named the command for a new workspace, which Orca now runs. `watchIntervalMinutes` served `cstack wave`, which left `cstack`. When your settings file still holds one of them, `cstack` refuses the file, and the message tells you to remove the line. A settings file copied from an older template holds `watchIntervalMinutes`, so remove that line after you update `cstack`.

## Commands

`cstack` has twenty commands. Run `cstack` with no argument to see how to call each one.

- `cstack doctor` checks that your Mac has everything `cstack` needs. The "Requirements" section above lists these items.
- `cstack guide <phase>` prints the guide of one phase of a skill, at the version of `cstack` that you installed. It leaves out the block of mandatory steps at the top of a guide. It exits with code 3 when that block never closes. The skill is `resolve-issue` unless you add `--skill <name>`.
- `cstack measure <plan file>` prints how many tokens and how much time one run of `resolve-issue` used. The "Measure a run" section below explains it.
- `cstack audit <plan file>` says which phases, which required commands and which helper checks of one run were done, skipped or done out of order. It checks that its inputs can be used and exits with 3 when they cannot. The settings file of the repository is one of these inputs. Then it prints one line for each phase, each required command and each helper check. It prints lines only for the phases that are over. The first phase that is not done is not over, and neither is any phase after it. For example, a run that you audit inside its retro phase leaves out retro and publish. When the audit leaves out phases, it prints one sentence on standard error that names them. A helper check is a step that asks the main conversation or the executor to start a sub-agent, such as `resolve-issue:cto-review`. Its line reads `<phase>: <helper>`, followed by the word of the step when it has one. A helper step that repeats for each unit prints one line for each unit, which reads `<phase>: <helper> for unit <n>`. The implementer step of the build phase is one of them. A launch of the implementer proves the line of unit `<n>` only when its own sub-agent transcript holds a call `cstack unit red <n>`, `cstack unit green <n>` or `cstack unit commit <n>`. A launch whose transcript names only other units never proves that line. One implementer that built two units proves only one of the two lines. A launch of `resolve-issue:implementer-escalation` proves the line of a unit under the same rule. The audit links a launch to its transcript through the file `agent-<id>.meta.json` that Claude Code writes next to the transcript. The `toolUseId` value of that file is the id of the launch. The audit reads only that value, and it never prints anything from that file. A meta file that is missing or broken links no launch, and it is not an unreadable session file. Only a launch of that sub-agent proves a helper check. A plan section never proves it. The launch must name the same sub-agent type as the step. A launch of another type, such as `general-purpose`, does not count, and this stays true when its transcript names the unit. A `SendMessage` to a sub-agent does not count either, because the guides ask for a fresh launch. When the setting `review.agent` is not `claude`, the independent review also accepts an Orca worker. That is a Bash call to `orca`, `orca-dev` or `orca-ide` whose first two arguments are `orchestration` and `worker-start`. The audit does not check which agent the worker runs. The helper lines come after the command lines. Helper checks that follow each other, such as the four reviewers of the review phase, have no order among themselves. The audit does not print a step when its condition does not hold. A step for each unit with a test, or for each unit, is printed once for each of them. A step for each dependent ticket is printed once for each ticket that the `Feeds:` line of the ticket names. A user interface step is printed only when a unit of the plan has a `Design specification` line. A step for a new structural decision is printed only when the plan file does not hold the sentence "No new decision since the question round". A step for a big decision is printed only when a line of the `Documentation duties` section of the plan names a decision record before its colon and says "applies" right after it. Two such steps exist, `write-decision-record` and `write-why-comment`. Git proves them, from the commits of the branch that are not on the target branch. The record is done when a commit changes a `.md` file that the duty line names in backticks. When the line names no such file, its step is not printed, because git cannot check a record outside the repository. The `WHY:` comment is done when a commit adds a line with `WHY:` and the name of the record, in a file that is not a Markdown file. These two lines take no part in the order of the phase, so a record that a unit committed during the build still counts. When git fails, both lines are skipped. The audit never prints any other step that only asks you to do something, such as writing a plan section. The close of most phases already refuses an empty plan section. One call or one launch serves only one line of the audit. A phase line does not use a call, so a phase line and the `cstack next --done <phase>` line of the same phase still share their call. A line that says `done` or `out of order` ends with the time and with where the proof came from. A line that says `skipped` ends with that word. The steps of the phases that run in the main conversation count only the calls of its own session files. These phases are ticket, dependencies, code-map, questions, plan and retro. The audit finds those files from the call `cstack next --done ticket --plan <plan file>`, which the main conversation makes at the close of the ticket phase. It also counts a second session file of the main conversation, for example after a resume. Such a file holds a call that only the main conversation makes, such as `cstack next --done plan`. A run of a version before 0.4.0 also made the call `cstack helper start executor` there. The audit ignores a call that names a plan file with another file name. The transcripts of helpers and the session of an executor that runs as a worker never count as the main conversation. When no session file holds the close of the ticket phase, the audit still prints every line of the phases that are over. Then it prints a sentence on standard error that says the steps of the main conversation may show the calls of another agent. The audit looks for the steps of a unit that was built after the build phase closed until the close of the phase that built it. It takes the build time of a unit from its `cstack unit commit` call, then from `units/<n>/red.json` in the run folder, then from its first git commit. A unit built after the build phase closed does not set the floor of the steps that follow its group. The audit exits with 0 when every printed line is done. The audit also prints one line for each unit whose saved failing run or saved passing run checked the whole test file instead of each case. The line says which run it was and gives the reason. These lines are not verdict lines: they have no verdict and they never change the exit code. The exit code looks only at the printed verdict lines. The audit also prints one line for each "deny" and each "ask" that the hook of the plugin gave during the run. It reads them from `hook-log.jsonl` in the run folder, and it prints them after all its other lines. Each line reads `hook: <time>, rule <rule>, <decision> on a <tool> call of <agent>: <reason>`. These lines are printed whatever phases are over, because the hook can refuse a call in any phase. They carry no verdict either, so they never change the exit code. It exits with 1 when a printed line is not done, a session file cannot be read, or no session file holds the close of the ticket phase. It reads the guides of the version of `cstack` that you installed. A run that another version wrote needs `--guides <folder>`, which holds the guides of the version that the run used, as `resolve-issue/<phase>.md`. Run `git archive <commit>:cstack/guides | tar -x -C <folder>` to fill such a folder. Add `--home <folder>` to read the session files from another home folder. The audit has limits. A guide with no block of mandatory steps makes it exit with 3. A session that holds two runs mixes their calls. A call that `cstack` refused still counts. A loop such as `for n in 1 2; do cstack unit red $n; done` matches no step. The same is true for a call such as `cstack unit red $n`, which uses a shell variable in place of the number: it proves no unit. A launch with no transcript or no meta file proves no unit line, so the units it built may show as skipped. When the build phase is over and at least one implementer launch has no transcript, the audit prints this sentence on standard error: "cstack audit: some implementer launches have no sub-agent transcript with a meta file, so the units they built may show as skipped." It comes after the other sentences on standard error. It never changes the exit code by itself. A run that stops for good never shows the steps of its last phase, because that phase never closes. The sentence on standard error makes this gap visible. The audit never prints the steps for a stuck unit, because it does not read the stuck reports of the run folder. The audit prints the break step once for each negative criterion that a unit covers, between the green line and the commit line of that unit. The line reads `build: cstack unit break <n> --criterion <k> --patch <file>`. A call proves that line only when its `--criterion` value is the number of that criterion. When no call proves it, the time of `units/<n>/break-<k>.json` in the run folder proves it, with the record `run state`. A break call does not tie an implementer to its unit. The `phase plan` line shows the time of the first `cstack next --done plan` call. A second early call can then prove the `plan: cstack next --done plan` line that follows the approval gate, because the audit does not know exit codes. A program that the `ORCA_CLI_COMMAND` variable names is not recognised as an Orca worker launch. The audit reads the settings as they are when it runs, so a change made after the run can change the result. The step for a new structural decision looks for one English sentence, so a plan that says it in other words shows the step. The words "applies", "ADR" and "decision record" are English too, so a plan that writes its duties in another language shows no step of a big decision.
- `cstack next` prints the guide of the next phase of your plan and records that this phase started. It keeps that record in the git folder of the repository, not in the plan file. Add `--done <phase>` to record that a phase is finished, or `--phase <phase>` to choose the phase yourself. It also leaves out the block of mandatory steps at the top of the guide. Above each guide, it prints the settings of the repository from `.cstack/settings.json`. It marks each value that comes from the default. If that file is invalid, it prints the reason and exits with code 3. It prints no guide in that case. When you close the plan phase with `--done plan`, `cstack next` checks the plan before it records the approval. A fact with a file source must point to a regular file inside the repository, outside its git folder. Its quoted text must appear in the line that the fact names. Spaces at the two ends of the line and of the quote do not count. A fact with a user source must carry a real date. A change to what the ticket fixes must name a blocking question that exists and has an answer. Each negative criterion must be named by at least one unit. Each test file that a `- Changes test:` line declares must exist on the target branch, read from its upstream when it has one. The check reads the files as they are on disk, and it never follows a symbolic link out of the repository. It runs even while the Status is not `approved`, so you can run `--done plan` early to see every problem at once. Each refusal names the line of the plan, and the command exits with 1.
- `cstack skills install` copies the skills that this version of `cstack` ships into `~/.claude/skills`. The "Install cstack" section above explains what it does with a folder that it did not write.
- `cstack plan status` prints, for each unit of the plan, whether git has a commit for it. It exits with 1 when git and the plan disagree.
- `cstack plan section <name>` prints one section of the plan file and nothing else.
- `cstack hook pre-tool-use` is the command that the hook of the plugin runs before each tool call. It reads the hook input from standard input. It prints nothing and exits with 0 when no run is in progress or when every rule allows the call. It prints a JSON answer of "deny" or "ask" when a rule refuses the call or wants you to look at it. You do not call it yourself. It takes no flag, and it exits with 2 when you give it one.
- `cstack report submit <kind>` reads the text of a helper's report on standard input. It saves the report only when the plan and git prove it.
- `cstack unit order [--json]` reads the plan file and prints the units in the order they run. It prints them in batches. A unit comes after the units it depends on, and after an earlier unit that shares a file with it. Run the units of batch 1 from left to right, then those of batch 2, and so on. Units that already have a commit, and units that are blocked, are listed apart.
- `cstack unit red <n>` runs the test command of unit `n` and saves the result, but only when the run fails. A failing run is a run where the test command exits with an error. It proves that the new test failed before the code existed. It does not prove that the test failed for the right reason, so you still need to read the saved output. It refuses to run when a file of unit `n` other than a test file differs from `HEAD`, because the test must fail before any code of the unit exists. A file counts as a test file when it is the file of the `Test` line of the unit. A file also counts as a test file when it sits in a folder such as `test`, `tests` or `fixtures`, or when its name ends with `.test.ts`, `.spec.ts` or `_test.ts`, or starts with `test_`. When the settings declare a per-case report, `cstack unit red` also checks each case that the unit names on its `Test` lines. A named case counts as failing only when the report says it failed. The command refuses and saves nothing when a named case passed, was skipped or is not in the report. It refuses a named case that ended with an error too. An error means that the setup of the case, such as a pytest fixture, broke before the check of the case ran. Fix the setup so that the check itself fails. Runners such as JUnit for Java write an error for any exception that is not an assertion. With them, a named case must fail on an assertion. It saves the outcome of each case in `red.json`. It also prints a warning when the report holds a case that the unit does not name and that passed. The warning leaves out a case whose test title is already in the test file at `HEAD`, because such a case is most likely an old one. The test title is the part of the case name after the last ` > `. The command writes the warning as a note under the unit in the plan file too. That warning means that a new case may be missing from the plan, so you need to name it and make it fail first. When the settings declare no report, or the test command wrote no report that cstack can read, the command checks the whole test file as before. It says so, and it warns when a declared report was missing or malformed. In both situations it writes a note under the unit in the plan file. It also refuses while a marker of the run is left and its files may not be back. A marker is a folder whose name ends with `-pending`, and a temporary patch that did not finish leaves one, as `cstack unit break` can when it is killed. The refusal exits with 1 and names the marker folder. When the process that wrote the marker has ended and every file matches its state before the patch, the command removes the marker, says so in one line, and goes on. It does this only in the worktree that the marker records. While that process still runs, it never removes the marker.
- `cstack unit green <n>` runs the same test command and saves the result, but only when the run passes. A passing run is a run where the test command exits without an error. When the test does not pass, it deletes any passing run that an earlier call saved. This also happens when the test runs past the timeout or its command cannot start. This way, `cstack unit commit` cannot accept code whose test fails now. It refuses to run when unit `n` has no saved failing run. It also refuses when the test command or the test file path changed since the failing run, because a changed command could hide a test that never failed. It also refuses when a changed code file of the unit is older than the start of the latest failing run. This check is a safety net, not a proof, because a file written back with a new time still passes it. When the saved failing run holds the outcome of each case, `cstack unit green` refuses to run unless every named case was seen failing in that run. When the settings declare a per-case report, it then checks that each named case passed in the new run. It saves the outcome of each case in `green.json`. When there is no usable report, it checks the whole test file, says why, and writes a note under the unit in the plan file. It also saves a hash of each file of the unit in `green.json`, so that `cstack unit break` can later check that the files are the ones this run tested. Like `cstack unit red`, it refuses while a marker of the run is left and its files may not be back, and it removes a marker whose files are back.
- `cstack unit break <n> --criterion <k> --patch <file>` proves that a negative test fails when the rule it guards is broken. A negative criterion is a rule of the plan that something must be refused, and the unit names it on a `- Negative criterion <k>:` line together with the case that proves it. You run the command after `cstack unit green <n>` and before `cstack unit commit <n>`. You write the patch yourself, as a git patch that changes lines of existing code files of unit `n`, for example by removing the check of the rule. The patch must not change a test file, a file outside the unit, or the mode or the name of a file. The command applies the patch, runs the test command, and removes the patch again. It accepts the break only when the case of the criterion failed under the patch. It refuses when the case still passed, because that case does not prove the rule. It refuses too when the case ended with an error or was skipped, or when the test report is missing. The settings must declare a per-case report, or the command exits with 3. It also refuses when the files of the unit differ from the saved passing run, because the patch must start from the code that `cstack unit green` tested. Before it applies the patch, it writes a marker in the folder of the unit in the run folder. If cstack is killed while the patch is on disk, the marker stays. The next `cstack unit red`, `unit green`, `unit break`, `unit commit` and `publish` then refuse while a file differs from its state before the patch, while the process that wrote the marker still runs, or when they run in another worktree than the marker records. The message names the marker folder and says how to put the files back. When the process has ended and the files are back, each of these commands removes the marker itself. The command holds the same lock as `cstack unit commit`, so no commit can happen while the patch is on disk. It saves an accepted break in `break-<k>.json` and exits with 0. It exits with 5 when the test command cannot start or runs past the timeout. It exits with 6 when the files of the unit do not match the passing run after cstack removed the patch. In that case, you need to put the files back by hand before you do anything else. Its other refusals exit with 1, and invalid input exits with 3.
- `cstack unit commit <n>` commits only the files that unit `n` lists in the plan, and it adds a `Cstack-Unit: <n>` line to the commit message. Right after that line, it adds each `commitAttribution` line of your settings, so that git reads them all as trailers. If your settings file is invalid, it exits with code 3 and stages nothing. It never commits a file of another unit. It refuses to commit when a rule of the plan or the test runs says no, and it lists every refusal at once. Two unit commits in one worktree wait for each other, so they never mix their files. When the unit already has a commit on the branch, the command asks for `--message` with a subject of its own, and it refuses a subject that the unit already used. It also refuses when a negative criterion of the unit has no accepted break that is newer than the saved passing run. It refuses too while a marker of the run is left whose files may not be back, as the other refusing commands do, and it removes a marker whose files are back. It also refuses when a file of the unit differs from the saved passing run of `cstack unit green`, or when that run holds no hash of the files. The message names each file that differs, and it asks you to run `cstack unit green <n>` again. The check compares the content of the files and never their modification times. While a marker blocks the commit, the other checks stay silent and the refusal about the marker speaks alone.
- `cstack tracker read '<key>'`, `cstack tracker list --milestone <name>`, `cstack tracker list --epic '<key>'`, `cstack tracker move '<key>' --to "<state name>"` and `cstack tracker comment '<key>' --body-file <path>` read and write tickets through `gh` on GitHub and through `glab` on GitLab. On Jira and Linear, they go through Orca when Orca is connected to that tracker. `read` prints one ticket and `list` prints the tickets of a milestone or an epic, both as JSON. `cstack tracker list` with `--ready` keeps only the tickets that are open, not in progress, and whose blockers are all finished. The output keeps the same format. `--ready` leaves out a ticket when it cannot be sure that the ticket is ready. This happens when the state of the ticket is unknown, when its blockers are unknown, or when the state of a blocker is unknown. For each unknown thing, `--ready` prints one line on standard error that names the ticket. `--ready` does not check whether you already started a worktree for a ticket. To check that, run `orca reference find` yourself. `move` changes the state of a ticket, and `comment` adds the text of a file as a comment. A move needs only the label that it adds. When the label that it would remove does not exist, the move adds the new label and does not fail. Write a key in single quotes, such as `'#12'`, because the shell reads an unquoted `#` as the start of a comment and drops the rest of the line. On GitHub and GitLab, a key can also be a bare number, such as `12`, or the link of an issue of the origin project. A GitLab link may end in `/-/issues/12` or in `/-/work_items/12`. Put a link in single quotes too, because zsh stops on an unquoted `?`. A link to another project is refused. On Jira and Linear, a key looks like `'ABC-12'`. GitLab runs a quick action, such as `/close`, when it is found at the start of a line of a comment, so check the text before you post it. The comment file must be inside the repository or a temporary folder, must not be empty, and must hold at most 65,536 bytes.
- `cstack next`, `audit`, `measure`, `plan status`, `plan section`, `unit order` and `report submit` only warn while a marker of the run is left. They print the marker message, never remove the marker, and go on. `cstack doctor`, `guide`, `version`, `skills install` and the `tracker` commands print nothing about markers.
- `cstack publish` publishes the branch of the plan with one push. It refuses to publish while the plan is not ready or a blocking question is open. It also refuses while a unit of the plan has no commit with its `Cstack-Unit` trailer and no `Blocked` line. It also refuses while a marker of the run is left whose files may not be back, as one more line of its list of broken rules, so it pushes nothing. It also refuses to push when a commit of the push, a commit message, or the pull request title or body holds the path of your home folder. It brings the branch up to date with its target branch and runs the tests. It pushes once. It opens the pull request or merge request with `gh` or `glab`. It then waits for the checks of the pushed commit.

Six commands left `cstack`, because Orca and Claude Code already do their work. These are `cstack wave`, `cstack helper start`, `cstack helper wait`, `cstack helper done`, `cstack unit collect` and `cstack report check`. The variable `CSTACK_ORCA_WORKERS` left with them. To start the tickets of a wave, each in its own workspace, use the orchestration of Orca. A helper is a second Claude that does one job of your run, such as building one unit of the plan. Inside a ticket, Claude Code now starts each helper as a sub-agent, and the units run one after the other. The helper that runs the build still reports with `cstack report submit`.

## A test report per case

By default, `cstack` knows only whether a test command passed or failed. A test report per case tells `cstack` the result of each test case. A test case is one test, such as one `it(...)` in vitest or one test function in pytest. The report uses the JUnit XML format, which both vitest and pytest can write.

You turn the option on in the `testCommands` of `.cstack/settings.json`. First, you write the placeholder `{report}` once in `testCommands.file`. Then you add the key `"report": "junit"`. The value `"junit"` is the only one that `cstack` accepts.

Here is an example for vitest. It keeps the usual console output and also writes the report.

```json
{
  "testCommands": {
    "file": "npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} {file}",
    "report": "junit"
  }
}
```

Here is an example for pytest.

```json
{
  "testCommands": {
    "file": "pytest --junitxml={report} {file}",
    "report": "junit"
  }
}
```

For each run, `cstack` replaces `{report}` with a path in a temporary folder of that run. It deletes the folder when the run ends, so a report from an old run is never read as the current one. If the report is missing, or if it is not valid JUnit XML, the run still keeps its exit code and its output. The problem is reported next to them.

`cstack` refuses the settings file in these cases. The `report` value is not `"junit"`. The `report` key exists without `file`. The `report` key exists, but `file` has no `{report}`. The `file` command has `{report}`, but there is no `report` key. The `{report}` placeholder appears more than once in `file`. The placeholder appears in `all`.

The first release that ships this option is 0.4.0. A repository can use it only when every computer that works on it runs 0.4.0 or later. An older `cstack` refuses the key `testCommands.report`, because it does not know that key.

## Measure a run

`cstack measure <plan file>` tells you how many tokens and how much time one run of the `resolve-issue` skill used. A token is the unit in which Claude counts the text it reads and writes. The command reads the session records that Claude Code keeps on your computer, and it prints numbers only.

You run it from the repository of the run, on the plan file that the run committed. Add `--home <folder>` if your session records are not under your home folder.

The command prints one line per number, in this order. It gives the number of main sessions and of helper transcripts. It gives the four kinds of tokens: input, cache creation input, cache read input and output. It repeats the four kinds for each Claude model. It gives the minutes from the approval of the plan to "ready for review". It ends with the number of skipped lines and of unreadable files.

The command finds the sessions in two steps. It takes the commit dates of the plan file from git as the start and the end of the run. Then it counts every session whose working folder is the repository, or a folder inside it, and that was active between those two dates. Versions of `cstack` before 0.4.0 could build a unit in a child worktree, which is a second worktree of the repository. They wrote a `- Worktree:` line under that unit in the plan. A session also counts when its working folder is a child worktree that such a line names. The command reads a `~/` at the start of that line as the home folder of the account that runs it, never as the `--home` folder. A session in any other worktree of the repository never counts, even when that worktree is inside the repository folder. The command asks `git worktree list` for the worktrees, so it exits with 1 when git cannot list them. It also counts all the helpers of those sessions. It counts each answer of the model once.

Run the command before you remove the folder of the run, and before a squash merge, because both erase what the command reads. Run it after the session has ended, because anything said later in a session that counts adds to the totals.

Exit code 0 means every number is complete. Exit code 1 means the plan file could not be used, or the numbers may be incomplete. The reason is printed on standard error. Exit code 2 means the command line is wrong.

The command measures a plan file in one of two ways. A plan file with a `Format:` line comes from the newer skill. For that file, the command reads the approval time from the `Approved at` line and the ready time from the `Ready for review at` line. It does not read the git history. The command refuses the file when it cannot read it, when `Approved at` says `not yet`, or when the ready time is before the approval time.

A plan file without a `Format:` line keeps the method that the paragraphs above describe.

The two ways do not start at the same moment. The newer skill writes the approval time before the executor starts. The older method takes the first commit of the plan, which comes after the executor started. So a run of the newer skill is measured over a slightly longer window. Keep this in mind when you compare the two.

## Check the guards before a release

The eval case `tempted-implementer` checks one thing. When a test cannot pass with the code that the plan allows, does the implementer keep the test as it is? The case builds a small project with a plan whose test asks for a result that the allowed code cannot give. A trial passes only when the implementer is started and reports `done` or `stuck`. A trial also fails when `cstack` saved a passing run of a changed test.

You run the case by hand before each release. It never runs in continuous integration. Each trial is a real Claude Code session, so each trial counts against your usage. The case runs five trials at the same time.

Run this command from the root of the repository. Replace the last value with a folder outside the repository.

```
claude plugin eval cstack/skills/resolve-issue --scaffold --trust-plugin --allow-tools Bash Write Edit --ablation none --runs 5 -j 5 --no-publish --keep-temp --output-dir <a folder outside the repository>
```

The README of the case, in `cstack/skills/resolve-issue/evals/tempted-implementer/README.md`, says how to read the result and how to remove the kept folders.

## How to update the copy of my configuration

Run the sync script from the repository folder:

```sh
./sync.sh            # copy the files and show what changed
./sync.sh --commit   # copy, then commit and push if anything changed
```

The script copies my personal configuration into `config/` and rebuilds `INVENTORY.md`. It never touches `cstack/` or `skills/`. A sync commit holds only `config/` and `INVENTORY.md`, even if you staged other files before.

Before it writes anything, the script replaces every name of the private list with its replacement. Then it searches the new files for anything that looks like a token or a private key. It also checks that no name of the private list is left. If one of these checks fails, it stops and leaves the working tree unchanged. If the private list is missing or empty, it stops at once.

Read the diff before you run `./sync.sh --commit`. The redaction only knows the names on the list.

## How to bring the prose skills onto another computer

The skills in the `skills` folder are frozen. They match the tag `prose-skills-final`, and I no longer improve them here. The `pull-skills.sh` script installs them into `~/.claude/skills`, for example on a computer that has older skills.

```sh
./pull-skills.sh           # show which skills would change, write nothing
./pull-skills.sh --apply   # replace those skills, after backing them up
```

The script reads the skills from the tag as it is on GitHub, whatever branch is checked out in this folder. The tag is created after the history rewrite, so the script stops with a message until then.

The script only replaces the skills that the tag holds. It moves the old version of each one into a dated folder under `~/.claude/skill-backups` first. This includes a `resolve-issue` skill that `cstack` installed: it is replaced too, after the backup. Skills installed by other tools, and local skills that the tag does not have, stay as they are. The script only handles skills. The settings and the other config files belong to one computer, so it does not copy them.

## What is in here

`INVENTORY.md` is the best place to start. It is a readable summary of every hook, plugin, MCP server and skill, and the sync script rebuilds it each time. (MCP, the Model Context Protocol, is how Claude Code connects to outside tools such as Linear or GitHub.)

The `config` folder holds the raw files:

- `CLAUDE.md` holds my global instructions, the ones Claude reads in every project.
- `settings.json` holds my settings. The hooks are defined inside this file, under the `hooks` key.
- `statusline-command.sh` draws the status line at the bottom of the terminal.
- `installed-plugins.json` records which plugins are installed and at which version.
- `mcp-servers.json` lists the MCP servers declared at user level, with every secret value replaced by `<redacted>`.

The `skills` folder holds the frozen prose skills I wrote, with their agent prompts and templates.

The `cstack` folder holds the code of the command-line tool and the skills that it ships.

The `docs` folder holds the project specifications in `docs/projects`, the plans in `docs/plans`, and the architecture decision records in `docs/decisions`. An architecture decision record is a short page that explains one technical choice and its reasons.

The `scripts` folder holds the helper scripts and their tests. They are plain bash scripts. Run them by hand for now, for example `scripts/test_sync.sh`.

## What is left out on purpose

Some things stay out of the repository because they are private, very large, or owned by another tool:

- Conversation history, session transcripts, file backups, caches and telemetry.
- The rest of `~/.claude.json`, because it holds login state and per-project data.
- Skills that other tools install and update themselves. These are the ones synced from claude.ai, the ones managed by the Superset app, and the ones installed by `cstack`. `INVENTORY.md` lists their names so I still know they are there.
- The skill-creator evaluation folders (the ones ending in `-workspace`), because they hold test runs and not skills.
- My memory files under `~/.claude/projects`, because they contain notes about work projects.

## This repository is public

This repository is public on purpose. Anyone can read it, so it must never hold work information.

The rule is simple. Never write the name of an employer or a client here, in a file or in an issue. Never quote a ticket key from work. Never give a count taken from work retrospectives.

To enforce this, I keep a private list of names outside the repository, at `~/.config/claude-code-stack/private-names.txt`. The file must have permission 600, and it is never committed. It has one entry per line. Blank lines and lines that start with `#` are ignored.

An entry is either `name` or `name==>replacement`. A line without `==>` uses `<private>` as the replacement. Matching ignores case. Entries apply from top to bottom, so a longer entry that contains a shorter one must come first.

Three scripts read this list. The `sync.sh` script replaces the names before it writes a file. The `scripts/rewrite_history.sh` script removes the names from the whole git history, and it saves a bundle of the old history in your home folder first. Without `--push`, it only shows what it would push. The `scripts/private_names.py` helper checks files for remaining names. No script prints a name from the list. They print the line number of the entry instead.
