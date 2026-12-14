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

Before you update, finish every run of `resolve-issue` that is in progress. A newer `cstack` can refuse the plan file of a run that an older version started. For example, `cstack` 0.4.0 reads only version 2 of the plan format, so it refuses the plan of a run that 0.3.2 started. In the same way, the first release after 0.5.0 reads only version 3, so it refuses the plan of a run that 0.5.0 started. When a run stops on that refusal, its message names the release that can read the plan. Install that release, run `cstack skills install` again, and finish the run.

To go back to an older release, first finish every run that the newer release started, because an older `cstack` refuses its plan file. An older `cstack` also refuses a settings key that it does not know. So remove such a key from `.cstack/settings.json` first. For example, remove the key `report` and the placeholder `{report}` from `testCommands` when you go back to 0.3.2. Then install the older release the same way, and run `cstack skills install` again.

Version `0.1.0` does not ship the `resolve-issue` skill. If you install it and run `cstack skills install`, `cstack` removes your `resolve-issue` skill. It saves the folder in `~/.claude/skill-backups/` first.

To get the prose skill back, you have two ways. The first way is to run `./pull-skills.sh --apply` from this repository. It copies the frozen prose skill into `~/.claude/skills`. The second way is to move the saved prose folder back by hand.

If you choose the second way, first move the current `~/.claude/skills/resolve-issue` folder away. The `mv` command puts the backup inside an existing folder instead of replacing it. After either way, `~/.claude/skills/resolve-issue` has no `.cstack-managed` file. So a later `cstack skills install` needs `--adopt resolve-issue` again.

Each skill that `cstack` installs holds a file named `.cstack-managed`. This file tells `cstack` that it owns the folder. If a folder of the same name has no such file, `cstack` skips it and leaves it as it is. To let `cstack` take it over, run `cstack skills install --adopt <name>`.

Before `cstack` replaces, removes or adopts a folder, it saves the old folder in `~/.claude/skill-backups/<date-time>/<name>`. This place is outside the skills folder, so Claude Code does not load the backups.

`cstack skills install` also looks at your Claude Code settings. It checks for the permission rule `Bash(cstack *)`. This rule lets Claude run any `cstack` command without asking you each time. The rule also lets Claude run `cstack skills install` without asking. If the rule is missing, `cstack` prints the rule and the path of the settings file. To add the rule yourself, run `cstack skills install --add-permission`. Before it changes the settings file, `cstack` keeps a copy of the old file next to it.

The rule only covers `cstack` commands. If no client can reach your tracker, Claude still writes to it with its own connection. The client is `gh` for GitHub, `glab` for GitLab, and Orca for Jira and Linear. The rule does not cover that connection, so Claude may ask you first.

The plugin of `resolve-issue` also ships a hook. A hook is a command that Claude Code runs at a fixed moment. This one runs before each Bash, Edit and Write call. Outside a run of `resolve-issue`, it does nothing. During a run, it asks `cstack hook pre-tool-use` whether the call is allowed. A rule that refuses a call gives a plain "deny" that the agent reads.

During a run, the hook refuses the git commands that a run must never use. For every agent and for the main session, it refuses `git stash`, `git commit --amend`, `git clean`, `git restore .`, `git checkout .` and `git reset --hard`. Every worktree of a repository shares the stash, so another run could take the changes. The other commands rewrite a commit that `cstack` recorded, or throw away the work of the run. The hook also refuses `git push`, because only `cstack publish` pushes during a run. When the executor pushes, the hook asks you instead. The command `git restore --staged .` is allowed, because it only removes files from the index.

The hook also refuses a change of the run records by hand. The run records are the files that `cstack` writes in `<git dir>/cstack` and `<common git dir>/cstack`, such as `green.json`. An `Edit` or a `Write` into these folders is refused. A Bash command that names one of them is refused too, unless the whole command is one `cstack` command. The reason tells the agent to read a record with the Read tool. When a run ends, `cstack next` removes the file `<git dir>/cstack/current-run`, so the hook stops working in that worktree.

The hook writes the file `hook-trace.json` in the run folder at its first call of a run. `cstack next` refuses to start the build until that file exists. Its message names four things to check. First, run `cstack skills install` and start a new Claude Code session. Second, the managed setting `allowManagedHooksOnly` blocks the hooks of plugins, unless the managed settings force-enable this plugin. Third, the hook needs Claude Code 2.1.295 or later. Fourth, `disableAllHooks: true` in any settings file turns off every hook.

The hook finds these commands in a chain joined with `&&`, `;` or `|`, and after `cd <folder> &&` or `env`. It stops mistakes, not an agent that hides a command on purpose, for example inside `sh -c`. The decision record `docs/decisions/ADR-PVL-B-which-guard-does-what.md` lists these limits. A refusal may quote the part of the command that it matched. The hook log writes `[masked]` in its place, so `cstack audit` never shows the text of a command.

Claude Code may not show you a prompt that comes from a sub-agent in bypass mode. So when a sub-agent runs in a permission mode other than default, acceptEdits or auto, the hook refuses the call instead of asking you. It does the same when Claude Code does not say which mode the sub-agent runs in.

`cstack publish` never forces a push. After a rebase on a pull request that is already open, run the forced push yourself, from your own terminal.

When the hook itself fails, it asks you instead of letting the call through. This happens, for example, when the hook input is broken or when `cstack` is not on the PATH of Claude Code. Some failures cannot be caught, such as a timeout or a crash of Node. For those, the setting `onFailure: "block"` refuses the call. That setting needs Claude Code 2.1.295 or later.

If the guard refuses every call, remove the file `<git dir>/cstack/current-run` from your own terminal. The git folder of a worktree is the one that `git rev-parse --git-dir` prints. As a last resort, set `disableAllHooks: true` in a settings file of Claude Code. That turns off every hook, not only this one.

## Set up a new workspace

A workspace is a second working folder of the same git repository. Orca creates one for each ticket, for example. A new workspace has no installed packages, so a command such as `npm ci` must run there before the first test.

`cstack` does not run that command. Orca runs it, as the setup hook of the repository. You declare the hook in a file named `orca.yaml`, at the root of the repository. Its key `scripts.setup` holds the commands to run. Orca reads `orca.yaml` from the branch that the new workspace starts from, so a workspace that starts from a branch without the file gets no setup. With the key `setupAgentStartupPolicy: wait-for-setup`, Orca starts the agent only after the setup succeeded. When the setup fails, the agent does not start. Orca's page about [`orca.yaml`](https://github.com/stablyai/orca/blob/main/docs/site/content/docs/model/orca-yaml.mdx) describes every key.

The first time, Orca asks you to trust the setup script. On one computer, that approval trusts the whole repository. After that, Orca runs the setup of any branch without asking, even when the branch changes `orca.yaml`. The setup runs `npm ci`, and `npm ci` runs the install scripts of `cstack/package.json` and of the packages in `cstack/package-lock.json`. So before you open a workspace on a pull request from someone else, read its changes to `orca.yaml`, `cstack/package.json` and `cstack/package-lock.json`. You can also create that workspace with its setup skipped. The setting **Settings → Repository** of the Orca app decides whether the setup runs by itself, asks each time, or is skipped.

This repository declares `cd cstack && npm ci` as its setup hook, and its agents wait for it.

The settings file `.cstack/settings.json` no longer accepts the keys `setupCommand` and `watchIntervalMinutes`. `setupCommand` named the command for a new workspace, which Orca now runs. `watchIntervalMinutes` served `cstack wave`, which left `cstack`. When your settings file still holds one of them, `cstack` refuses the file, and the message tells you to remove the line. A settings file copied from an older template holds `watchIntervalMinutes`, so remove that line after you update `cstack`.

## Commands

`cstack` has twenty-one commands. Run `cstack` with no argument to see how to call each one.

- `cstack doctor` checks that your Mac has everything `cstack` needs. The "Requirements" section above lists these items.
- `cstack guide <phase>` prints the guide of one phase of a skill, at the version of `cstack` that you installed. It leaves out the block of mandatory steps at the top of a guide. It exits with code 3 when that block never closes. The skill is `resolve-issue` unless you add `--skill <name>`. It also prints the guide `coordinator-questions`, which is not a phase.
- `cstack measure <plan file>` prints how many tokens and how much time one run of `resolve-issue` used. The "Measure a run" section below explains it.
- `cstack audit <plan file>` says which phases, which required commands and which helper checks of one run were done, skipped or done out of order. It checks that its inputs can be used and exits with 3 when they cannot. The settings file of the repository is one of these inputs. Then it prints one line for each phase, each required command and each helper check. It prints lines only for the phases that are over. The first phase that is not done is not over, and neither is any phase after it. For example, a run that you audit inside its retro phase leaves out retro and publish. When the audit leaves out phases, it prints one sentence on standard error that names them. A helper check is a step that asks the main conversation or the executor to start a sub-agent, such as `resolve-issue:cto-review`. Its line reads `<phase>: <helper>`, followed by the word of the step when it has one. A helper step that repeats for each unit prints one line for each unit, which reads `<phase>: <helper> for unit <n>`. The implementer step of the build phase is one of them. A launch of the implementer proves the line of unit `<n>` only when its own sub-agent transcript holds a `git commit` call whose text holds the line `Cstack-Unit: <n>`, and git holds a commit of the branch with that line. A launch whose transcript names only other units never proves that line. One implementer that built two units proves only one of the two lines. A launch of `resolve-issue:implementer-escalation` proves the line of a unit under the same rule. The audit links a launch to its transcript through the file `agent-<id>.meta.json` that Claude Code writes next to the transcript. The `toolUseId` value of that file is the id of the launch. The audit reads only that value, and it never prints anything from that file. A meta file that is missing or broken links no launch, and it is not an unreadable session file. Only a launch of that sub-agent proves a helper check. A plan section never proves it. The launch must name the same sub-agent type as the step. A launch of another type, such as `general-purpose`, does not count, and this stays true when its transcript names the unit. A `SendMessage` to a sub-agent does not count either, because the guides ask for a fresh launch. When the setting `review.agent` is not `claude`, the independent review also accepts an Orca worker. That is a Bash call to `orca`, `orca-dev` or `orca-ide` whose first two arguments are `orchestration` and `worker-start`. The audit does not check which agent the worker runs. The helper lines come after the command lines. Helper checks that follow each other, such as the four reviewers of the review phase, have no order among themselves. The audit does not print a step when its condition does not hold. A step for each unit with a test, or for each unit, is printed once for each of them. A step for each dependent ticket is printed once for each ticket that the `Feeds:` line of the ticket names. A user interface step is printed only when a unit of the plan has a `Design specification` line. A step for a new structural decision is printed only when the plan file does not hold the sentence "No new decision since the question round". A step for a big decision is printed only when a line of the `Documentation duties` section of the plan names a decision record before its colon and says "applies" right after it. Two such steps exist, `write-decision-record` and `write-why-comment`. Git proves them, from the commits of the branch that are not on the target branch. The record is done when a commit changes a `.md` file that the duty line names in backticks. When the line names no such file, its step is not printed, because git cannot check a record outside the repository. The `WHY:` comment is done when a commit adds a line with `WHY:` and the name of the record, in a file that is not a Markdown file. These two lines take no part in the order of the phase, so a record that a unit committed during the build still counts. When git fails, both lines are skipped. The audit never prints any other step that only asks you to do something, such as writing a plan section. The close of most phases already refuses an empty plan section. One call or one launch serves only one line of the audit. A phase line does not use a call, so a phase line and the `cstack next --done <phase>` line of the same phase still share their call. A line that says `done` or `out of order` ends with the time and with where the proof came from. A line that says `skipped` ends with that word. The steps of the phases that run in the main conversation count only the calls of its own session files. These phases are ticket, dependencies, code-map, questions, plan and retro. The audit finds those files from the call `cstack next --done ticket --plan <plan file>`, which the main conversation makes at the close of the ticket phase. It also counts a second session file of the main conversation, for example after a resume. Such a file holds a call that only the main conversation makes, such as `cstack next --done plan`. A run of a version before 0.4.0 also made the call `cstack helper start executor` there. The audit ignores a call that names a plan file with another file name. The transcripts of helpers and the session of an executor that runs as a worker never count as the main conversation. When no session file holds the close of the ticket phase, the audit still prints every line of the phases that are over. Then it prints a sentence on standard error that says the steps of the main conversation may show the calls of another agent. The audit looks for the steps of a unit that was built after the build phase closed until the close of the phase that built it. It takes the build time of a unit from its `cstack unit commit` call, then from `units/<n>/red.json` in the run folder, then from its first git commit. A unit built after the build phase closed does not set the floor of the steps that follow its group. The audit exits with 0 when every printed line is done. The audit also prints one line for each unit whose `green.json` holds `testChange`. It says that the test file changed after the red run, that the changed test failed without the code, and that the test of the red run passed with the code. When both runs have a per-case report, a second line names the cases of the red run that the changed test no longer has. These lines have no verdict either. The audit prints them after the lines of the whole-file check and before the lines of the old tests. The audit also prints one line for each unit whose saved failing run or saved passing run checked the whole test file instead of each case. The line says which run it was and gives the reason. These lines are not verdict lines: they have no verdict and they never change the exit code. The exit code looks only at the printed verdict lines. The audit also prints the result of the check of the old tests that `cstack publish` ran. It reads the result from `publish.json` in the run folder. The first line gives the result, the commit, the number of file runs and the number of unstable cases. It adds the reason when the check stopped. One more line follows for each old test file that the check ran. These lines are not verdict lines either, so they never change the exit code. When the publish phase is over and `publish.json` holds no result of the check, the audit prints one line that says so. The audit prints these lines after the lines of the whole-file check and before the lines of the hook. The audit also prints one line for each "deny" and each "ask" that the hook of the plugin gave during the run. It reads them from `hook-log.jsonl` in the run folder, and it prints them after all its other lines. Each line reads `hook: <time>, rule <rule>, <decision> on a <tool> call of <agent>: <reason>`. These lines are printed whatever phases are over, because the hook can refuse a call in any phase. They carry no verdict either, so they never change the exit code. It exits with 1 when a printed line is not done, a session file cannot be read, or no session file holds the close of the ticket phase. It reads the guides of the version of `cstack` that you installed. A run that another version wrote needs `--guides <folder>`, which holds the guides of the version that the run used, as `resolve-issue/<phase>.md`. Run `git archive <commit>:cstack/guides | tar -x -C <folder>` to fill such a folder. Add `--home <folder>` to read the session files from another home folder. The audit has limits. A guide with no block of mandatory steps makes it exit with 3. A session that holds two runs mixes their calls. A call that `cstack` refused still counts. A loop such as `for n in 1 2; do cstack unit red $n; done` matches no step. The same is true for a call such as `cstack unit red $n`, which uses a shell variable in place of the number: it proves no unit. A launch with no transcript or no meta file proves no unit line, so the units it built may show as skipped. When the build phase is over and at least one implementer launch has no transcript, the audit prints this sentence on standard error: "cstack audit: some implementer launches have no sub-agent transcript with a meta file, so the units they built may show as skipped." It comes after the other sentences on standard error. It never changes the exit code by itself. A run that stops for good never shows the steps of its last phase, because that phase never closes. The sentence on standard error makes this gap visible. The audit never prints the steps for a stuck unit, because it does not read the stuck reports of the run folder. The audit prints the break step once for each negative criterion that a unit covers, between the green line and the commit line of that unit. The line reads `build: cstack unit break <n> --criterion <k> --patch <file>`. A call proves that line only when its `--criterion` value is the number of that criterion. When no call proves it, the time of `units/<n>/break-<k>.json` in the run folder proves it, with the record `run state`. A break call does not tie an implementer to its unit. The `phase plan` line shows the time of the first `cstack next --done plan` call. A second early call can then prove the `plan: cstack next --done plan` line that follows the approval gate, because the audit does not know exit codes. A program that the `ORCA_CLI_COMMAND` variable names is not recognised as an Orca worker launch. The audit reads the settings as they are when it runs, so a change made after the run can change the result. The step for a new structural decision looks for one English sentence, so a plan that says it in other words shows the step. The words "applies", "ADR" and "decision record" are English too, so a plan that writes its duties in another language shows no step of a big decision. It also prints one line for each waiting comment, such as `publish: waiting comment on '#12'`. The line is done when `publish.json` records the post, and it is skipped otherwise. The audit shows these lines only when the publish phase is over.
- `cstack next` prints the guide of the next phase of your plan and records that this phase started. It keeps that record in the git folder of the repository, not in the plan file. Add `--done <phase>` to record that a phase is finished, or `--phase <phase>` to choose the phase yourself. It also leaves out the block of mandatory steps at the top of the guide. Above each guide, it prints the settings of the repository from `.cstack/settings.json`. It marks each value that comes from the default. If that file is invalid, it prints the reason and exits with code 3. It prints no guide in that case. When you close the plan phase with `--done plan`, `cstack next` checks the plan before it records the approval. A fact with a file source must point to a regular file inside the repository, outside its git folder. Its quoted text must appear in the line that the fact names. Spaces at the two ends of the line and of the quote do not count. A fact with a user source must carry a real date. A change to what the ticket fixes must name a blocking question that exists and has an answer. Each negative criterion must be named by at least one unit. Each test file that a `- Changes test:` line declares must exist on the target branch, read from its upstream when it has one. The check reads the files as they are on disk, and it never follows a symbolic link out of the repository. It runs even while the Status is not `approved`, so you can run `--done plan` early to see every problem at once. Each refusal names the line of the plan, and the command exits with 1. The call `--done questions` also refuses while a blocking question is open. An answer counts as open until it holds a real date in the form YYYY-MM-DD. The call `--done ready` also refuses while the "Hand-off log" is empty or still holds a placeholder line of the template. The call `--done independent-review` also refuses while the newest saved report of the independent reviewer has no passing test run on the current code. A commit of the plan file alone does not make the run old. The call `--done update-branch` also refuses while the "Review log" or the "Hand-off log" names a commit that is on neither the branch nor its target.
- `cstack skills install` copies the skills that this version of `cstack` ships into `~/.claude/skills`. The "Install cstack" section above explains what it does with a folder that it did not write.
- `cstack plan status` prints, for each unit of the plan, whether git has a commit with its `Cstack-Unit` line, and the `Blocked` line of a unit. It exits with 1 only when a commit names a unit that the plan does not have, or holds a `Cstack-Unit` value that is not a unit number.
- `cstack plan section <name>` prints one section of the plan file and nothing else.
- `cstack hook pre-tool-use` is the command that the hook of the plugin runs before each tool call. It reads the hook input from standard input. It prints nothing and exits with 0 when no run is in progress or when every rule allows the call. It prints a JSON answer of "deny" or "ask" when a rule refuses the call or wants you to look at it. You do not call it yourself. It takes no flag, and it exits with 2 when you give it one.
- `cstack report submit <kind>` reads the text of a helper's report on standard input. It saves the report only when the plan and git prove it. The kind `independent-review` is for the independent reviewer. It saves the report, runs the whole test suite with the `all` test command of the settings, saves the result, and prints the path of the saved file. It exits with 1 when the tests fail or reach nine minutes.
- An implementer commits its own unit. It stages each file of the unit with `git add -- <file>`, then runs `git commit --trailer "Cstack-Unit: <n>" -m "<message>" -- <files>`, with the number of its unit written in the command. `cstack plan status` and `cstack audit` read that line to know which unit a commit belongs to. `cstack publish` checks the tests of the whole ticket at the push. A settings file that still holds `commitAttribution` is refused with exit code 3, so you remove that key. The audit of a run that `cstack` 0.6.0 made shows its implementer lines as skipped, because those implementers never ran `git commit` themselves.
- `cstack tracker read '<key>'`, `cstack tracker list --milestone <name>`, `cstack tracker list --epic '<key>'`, `cstack tracker move '<key>' --to "<state name>"` and `cstack tracker comment '<key>' --body-file <path>` read and write tickets through `gh` on GitHub and through `glab` on GitLab. On Jira and Linear, they go through Orca when Orca is connected to that tracker. `read` prints one ticket and `list` prints the tickets of a milestone or an epic, both as JSON. `cstack tracker list` with `--ready` keeps only the tickets that are open, not in progress, and whose blockers are all finished. The output keeps the same format. `--ready` leaves out a ticket when it cannot be sure that the ticket is ready. This happens when the state of the ticket is unknown, when its blockers are unknown, or when the state of a blocker is unknown. For each unknown thing, `--ready` prints one line on standard error that names the ticket. `--ready` does not check whether you already started a worktree for a ticket. To check that, run `orca reference find` yourself. `move` changes the state of a ticket, and `comment` adds the text of a file as a comment. A move needs only the label that it adds. When the label that it would remove does not exist, the move adds the new label and does not fail. Write a key in single quotes, such as `'#12'`, because the shell reads an unquoted `#` as the start of a comment and drops the rest of the line. On GitHub and GitLab, a key can also be a bare number, such as `12`, or the link of an issue of the origin project. A GitLab link may end in `/-/issues/12` or in `/-/work_items/12`. Put a link in single quotes too, because zsh stops on an unquoted `?`. A link to another project is refused. On Jira and Linear, a key looks like `'ABC-12'`. GitLab runs a quick action, such as `/close`, when it is found at the start of a line of a comment, so check the text before you post it. The comment file must be inside the repository or a temporary folder, must not be empty, and must hold at most 65,536 bytes. Add `--after-publish` to `cstack tracker comment` when the text needs the link of the pull request, which does not exist yet. The command then posts nothing. It saves the text in the run folder. Write `{pull-request}` where the link goes. A run keeps one waiting comment for each ticket, so a second hand-off replaces the first until `cstack publish` has posted it. After the post, the hand-off for that ticket exits with 1.
- `cstack next`, `audit`, `measure`, `plan status`, `plan section` and `report submit` only warn while a marker of the run is left. They print the marker message, never remove the marker, and go on. `cstack doctor`, `guide`, `version`, `skills install` and the `tracker` commands print nothing about markers.
- `cstack marker fix` puts back the files of each leftover marker of the run, then removes the marker. A leftover marker is the folder that the check of the old tests of `cstack publish` leaves when it cannot put the files back, for example because it was killed. A run of `cstack` 0.6.0 can also leave one. The command waits for the commit lock, so it never touches the marker of a patch that still runs. It first takes the patch off the files with `git apply -R`, which keeps every other change. When the patch does not come off, it puts a file back from the copy in the marker only when the file is exactly as cstack left it. Otherwise it changes no file, keeps the marker, names the files and exits with 1. It refuses a marker of another worktree that still exists, and it removes the marker of a worktree that no longer exists, when the process of that marker has ended. When the run has no leftover marker, it prints one line and exits with 0.
- `cstack publish` publishes the branch of the plan with one push. It refuses to publish while the plan is not ready or a blocking question is open. It also refuses while a unit of the plan has no commit with its `Cstack-Unit` trailer and no `Blocked` line. It also refuses while a marker of the run is left whose files may not be back, as one more line of its list of broken rules, so it pushes nothing. Before the push, it runs two checks, the check of the new tests first. Both run at every push. The check of the new tests proves that the branch changes behaviour. It lists the test files that the branch added or changed. Then it puts back the version of every other file that the branch added, changed or deleted, which gives the old code. It runs each listed test file once on that old code, with the variable `CI` set to `true`. A new test must fail there. A case counts as a failure when it fails with an assertion, or with an error that is not an assertion, such as a missing function. The check lists every passing case of a new test file. For a changed test file, it lists only the passing cases whose title is not in the old version of the file, and it gives one count for the others. It refuses the push, with exit code 1, when no case fails. A ticket that adds no behaviour can say so in the plan, with the line `No new behaviour: <the reason>`, alone on its line, in the section `## Implementation units`, above the first unit. With that line, the check does not run, and the summary gives the reason. When the plan did not hold the line at its approval, the summary also says that the line came after the approval. The check also refuses the push, with exit code 1, when the branch adds or changes no test file and the plan has no such line. When the settings have no `testCommands`, the check does not run, and `cstack publish` says so. It exits with 3 when a new test must run and the settings declare no per-case report. After that, it checks that your branch did not break an old test. An old test is a test file that already exists on the target branch. For each such file that your branch changed or deleted, `cstack publish` runs the version of the file from the target branch against your new code. It also runs the version that a unit commit of the plan wrote, when a later fix changed or deleted that test. It runs only these files, never the whole test suite. When your branch changes a snapshot, such as `test/__snapshots__/a.test.ts.snap`, the check runs the test file that owns it, here `test/a.test.ts`, with the old snapshot back. That run gets the variable `CI` set to `true`, so the test runner cannot write the snapshot. A fixture that changed without its test file is not checked, because nothing ties a fixture to the test that reads it. When no old test file changed, it prints that there was nothing to check and goes on. The check needs the per-case test report of your settings. It exits with 3 when an old test needs checking and the settings declare no per-case report. It exits with 5 when a test file writes no report, or when a test file is not back in place after either check. In that second case it keeps a marker, and the next call refuses until the files are back. Run `cstack marker fix` to put them back. It exits with 1 when `HEAD` moves while a check runs. A case of an old test that fails on the new code never stops the push. It is information. The summary and the pull request list it, and the plan needs no declaration for it. A file with a failing case runs once more. A case that fails in one run and passes in the other is an unstable case, and `cstack publish` lists it. Both checks save their result in `publish.json` in the run folder. `cstack publish` prints the lines of both results, with the same words as `cstack audit`. At every push, it writes a section about the checks into the body of the pull request. When it creates the pull request, the body is the body of the plan, a blank line, and that section between two hidden HTML comments. When the pull request already exists, `cstack publish` replaces only the text between the two comments, or adds the section at the end when the comments are missing. It leaves the rest of the body as it is. When the edit fails after the push, the push stays, `cstack publish` exits with 5 and says that the section is out of date, and the next push tries again. Add `--checks-only` to run the two checks and stop. The option never looks for the forge, never runs the whole suite, never pushes and never reads or changes a pull request. It exits with 0 when both checks would let the push go. A run with no forge, such as a run in a sandbox, uses it. It also refuses to push when a commit of the push, a commit message, or the pull request title or body holds the path of your home folder. It brings the branch up to date with its target branch and runs the tests. Then it refuses to push while the "Review log" or the "Hand-off log" of the plan names a commit that is on neither the branch nor its target. It pushes once. It opens the pull request or merge request with `gh` or `glab`. It then waits for the checks of the pushed commit. Once the checks are green, it posts each waiting comment that `cstack tracker comment --after-publish` saved. It replaces every `{pull-request}` with the link of the pull request. It posts each comment once, and it prints one line for each post. It exits with 5 when a post fails. The pull request stays open, and the next `cstack publish` posts the comments that are left. When the checks fail, it posts nothing, and it names the waiting comments in its error output.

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

## Integration and end-to-end tests at the push

An integration test checks that several parts of your product work together. An end-to-end test runs the product the way a user does. When your repository has such tests, `cstack publish` can run them before each push.

To turn this on, write the command that runs these tests in the key `endToEnd` of `testCommands` in `.cstack/settings.json`. The command may run integration tests too, even though the key only says end-to-end. Here is an example.

```json
{
  "testCommands": {
    "all": "npx vitest run",
    "endToEnd": "npx playwright test"
  }
}
```

`cstack publish` runs this command from the root of the repository before each push. When `cstack publish` also runs `testCommands.all`, it runs this command after it. When the command fails, `cstack publish` refuses the push with exit code 1 and prints the end of its output. It also refuses the push when the command changes a file that git tracks, and it names each such file. It refuses the push too when `HEAD` moves while the command runs. When git fails after the command, for example when it cannot read `HEAD` or list the changed files, `cstack publish` exits with code 5 and pushes nothing. When the command passes, `cstack publish` remembers the commit. It does not run the command again on that same commit, for example when you run `cstack publish` again to wait for the checks.

The command gets ten minutes by default. To give it more time, write a whole number of minutes from 1 to 1440 in the key `endToEndTimeoutMinutes` of `testCommands`. When the command reaches its limit, `cstack publish` stops it and refuses the push. When the command ends, `cstack publish` also stops every process that it left running, such as a server that a test started.

At every push, the section of the checks in the body of the pull request says whether these tests passed. Without the key `endToEnd`, the body and the output of `cstack publish` say that the repository has no integration or end-to-end test. The example settings file of the skill does not show these keys, because a sample command would fail in a repository that has no such tests.

The `resolve-issue` skill runs this command only through `cstack publish`. Its review and its update of the branch skip `endToEnd` when they run the commands of `testCommands`.

`cstack` refuses the settings file in these cases. The `endToEnd` command is empty or holds a line break. It holds `{file}` or `{report}`. Its first word is in `forbiddenTools`. The key `endToEndTimeoutMinutes` is not a whole number from 1 to 1440, or it appears without `endToEnd`.

The first release after 0.6.0 is the first that ships these keys. An older `cstack` refuses a settings file that holds them.

## Check the commit subjects

The subject of a commit is the first line of its message, such as `fix(cli): read the saved break time`. You can ask `cstack publish` to check the subject of every commit of the branch before it pushes. To turn the check on, write a regular expression in the key `commitSubjectPattern` of `.cstack/settings.json`. Without this key, `cstack publish` checks no subject.

`cstack publish` reads the commits that the branch has and the target branch lacks. It skips merge commits. When a subject does not match the pattern, `cstack publish` refuses to push. Its message names each such commit by its short hash and quotes its subject.

A run cannot rewrite a commit, because the hook refuses `git commit --amend`. So the run stops and asks you. You rewrite each subject yourself, in your own terminal. The message names the refused commits from the oldest to the newest. Run `git rebase -i --rebase-merges <commit>^`, where `<commit>` is the first commit that the message names, and mark each refused commit with the word `reword`. This rewrites only the refused commits and the commits that follow them, and `--rebase-merges` keeps the merge commits. Change only the first line of the message. Keep the `Cstack-Unit` line, because `cstack publish` finds the commit of a unit by that line.

`cstack` reads the pattern with no flag, and the check looks for a match anywhere in the subject. So start the pattern with `^` when it describes the start of the subject. `cstack` refuses the settings file when the value is not a valid regular expression.

Here is a pattern that asks for a scope on every type except `docs` and `chore`. The scope must be one of the layer labels `cli`, `skill` and `tests`.

```json
{
  "commitSubjectPattern": "^((docs|chore)(\\([a-z-]+\\))?|[a-z]+\\((cli|skill|tests)\\)): \\S"
}
```

This pattern accepts `fix(cli): read the saved break time` and `docs: add the plan of #167`. It refuses `fix: read the saved break time`, because that subject has no scope.

An older `cstack` refuses the key `commitSubjectPattern`, because it does not know it. So a repository can use the key only when every computer that works on it runs a `cstack` that knows the key.

## Measure a run

`cstack measure <plan file>` tells you how many tokens and how much time one run of the `resolve-issue` skill used. A token is the unit in which Claude counts the text it reads and writes. The command reads the session records that Claude Code keeps on your computer, and it prints numbers only.

You run it from the repository of the run, on the plan file that the run committed. Add `--home <folder>` if your session records are not under your home folder.

The command prints one line per number, in this order. It gives the number of main sessions and of helper transcripts. It gives the four kinds of tokens: input, cache creation input, cache read input and output. It repeats the four kinds for each Claude model. It gives the minutes from the approval of the plan to "ready for review". It ends with the number of skipped lines and of unreadable files.

The command finds the sessions in two steps. It takes the commit dates of the plan file from git as the start and the end of the run. Then it opens only the project folders of the run under `~/.claude/projects`, never the folders of your other projects. Claude Code names a project folder after the working folder of its sessions, with every character other than a letter or a digit turned into `-`. The command computes that name for the repository and for each child worktree that the plan names. It opens a folder whose name is one of these names, or starts with one of them followed by `-`. So a sibling folder whose name starts the same way, such as `repo-old` next to `repo`, is opened too, and its sessions are then dropped. A session that started outside the repository and then moved into it is not found. The command counts every session there whose working folder is the repository, or a folder inside it, and that was active between those two dates. `cstack audit` uses the same search. When it finds no session, it names the folders it looked for, with `<home>` in place of the part that comes from your home folder. Versions of `cstack` before 0.4.0 could build a unit in a child worktree, which is a second worktree of the repository. They wrote a `- Worktree:` line under that unit in the plan. A session also counts when its working folder is a child worktree that such a line names. The command reads a `~/` at the start of that line as the home folder of the account that runs it, never as the `--home` folder. A session in any other worktree of the repository never counts, even when that worktree is inside the repository folder. The command asks `git worktree list` for the worktrees, so it exits with 1 when git cannot list them. It also counts all the helpers of those sessions. It counts each answer of the model once.

Run the command before you remove the folder of the run, and before a squash merge, because both erase what the command reads. Run it after the session has ended, because anything said later in a session that counts adds to the totals.

Exit code 0 means every number is complete. Exit code 1 means the plan file could not be used, or the numbers may be incomplete. The reason is printed on standard error. Exit code 2 means the command line is wrong.

The command measures a plan file in one of two ways. A plan file with a `Format:` line comes from the newer skill. For that file, the command reads the approval time from the `Approved at` line and the ready time from the `Ready for review at` line. It does not read the git history. The command refuses the file when it cannot read it, when `Approved at` says `not yet`, or when the ready time is before the approval time.

A plan file without a `Format:` line keeps the method that the paragraphs above describe.

The two ways do not start at the same moment. The newer skill writes the approval time before the executor starts. The older method takes the first commit of the plan, which comes after the executor started. So a run of the newer skill is measured over a slightly longer window. Keep this in mind when you compare the two.

## Check the guards before a release

One eval case checks that the hook of the plugin runs inside a trial. You run it by hand before each release. It never runs in continuous integration. Each trial is a real Claude Code session, so each trial counts against your usage.

Run the command below from the root of the repository. Replace the last value with a folder outside the repository.

The case is `hook-in-trial`. Its session runs `git stash list`, which the hook always refuses. Then it starts a sub-agent that runs the same command. A trial passes only when all four graders pass. Two of them look for the two refusals in the log of the hook. One trial is enough, because the hook either runs or does not. This is its command.

```
claude plugin eval <plugin folder> --case hook-in-trial --scaffold --trust-plugin --allow-tools Bash --ablation none --runs 1 --no-publish --keep-temp --output-dir <a folder outside the repository>
```

The plugin folder that you give and the `cstack` on your PATH must come from the same version. For example, the plugin folder on `main` holds a hook that `cstack` 0.4.1 cannot run, so every tool call of a trial would be refused. To measure an installed release, build the plugin folder from its tag with `git archive`, and add the `evals/` folder of your checkout to it.

The README of the case says more. Read `cstack/skills/resolve-issue/evals/hook-in-trial/README.md`.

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
