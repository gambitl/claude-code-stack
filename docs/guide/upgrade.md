# Update or go back

This page explains how to move from one version of `cstack` to another, in both directions. The release notes of each version are in [`docs/releases/`](../releases/). Read the notes of the new version before you update.

## Update to a newer version

First, finish every run of `resolve-issue` that is in progress. The next section explains why.

Then run the two commands of the install, with the link of the newer release. Replace `<version>` with the new version.

```sh
npm install -g https://github.com/gambitl/claude-code-stack/releases/download/v<version>/gambitl-cstack-<version>.tgz
cstack skills install
```

Do not skip the second command. The skills and the hook of the old version may not match the new `cstack`. Then start a new Claude Code session, because Claude Code loads the skills and the hook only when a session starts.

Do not use `npm update -g`. It cannot update `cstack`, and it stops with a 404 error.

## Finish the runs in progress first

A newer `cstack` can refuse a run that an older version started. When a run stops on such a refusal, its message names the release that can read the run. Install that release, run `cstack skills install` again, and finish the run there.

Up to 0.7.0, each run kept a plan file, and the format of that file changed several times.

- `cstack` 0.4.0 reads only version 2 of the plan format. So it refuses the plan of a run that 0.3.2 started.
- The first release after 0.5.0 reads only version 3. So it refuses the plan of a run that 0.5.0 started.
- `cstack` 0.7.0 reads only version 4. So it refuses the plan of a run that 0.6.0 started.

`cstack` 0.8.0 has no plan file at all, so it cannot finish a run that 0.7.0 started. When 0.8.0 refuses such a run, its message names 0.7.0. Install 0.7.0 again, run `cstack skills install`, and finish the run there. You can also leave that run with `cstack next --new` of 0.8.0.

A run that 0.8.0 started can finish with 0.9.0. The run state keeps the same format, so you do not need to finish such a run first. One rule is new: from 0.9.0, `cstack publish` refuses to push while the build phase is open. Its message says to close the phase with `cstack next --done build`.

A run that 0.9.0 started can finish with 0.10.0. The run state keeps the same format, so you do not need to finish such a run first.

## Go back to an older version

First, finish every run that the newer release started. An older `cstack` can refuse a run that a newer release started. For example, 0.7.0 cannot read a run that 0.8.0 started, because 0.8.0 names a run after its ticket and keeps no plan file.

Version 0.8.0 is the exception for a run that 0.9.0 started. The run state keeps the same format, so 0.8.0 can read such a run. You do not need to finish it first.

For the same reason, 0.9.0 can read a run that 0.10.0 started. On Linux or WSL 2, do not go back to 0.9.0, because 0.9.0 supports only macOS.

An older `cstack` also refuses a settings key that it does not know. So remove such a key from `.cstack/settings.json` first. For example, when you go back to 0.8.0, remove the key `strictHomePaths`. When you go back to 0.3.2, remove the key `report` and the placeholder `{report}` from `testCommands`. [The settings file](settings.md) names the first version that knows each recent key.

Then install the older release with the same two commands, and run `cstack skills install` again.

## Version 0.1.0 and the prose skill

Version 0.1.0 does not ship the `resolve-issue` skill. When you install it and run `cstack skills install`, `cstack` removes your `resolve-issue` skill. It saves the folder in `~/.claude/skill-backups/` first.

You have two ways to get the old prose skill back. The prose skill is the old version of `resolve-issue`. Claude did every step of it by hand, because `cstack` did not exist yet.

- Run `./pull-skills.sh --apply` from a clone of this repository. It copies the frozen prose skill into `~/.claude/skills`.
- Move the saved prose folder back by hand. First move the current `~/.claude/skills/resolve-issue` folder away. Otherwise the `mv` command puts the backup inside the existing folder instead of replacing it.

After either way, `~/.claude/skills/resolve-issue` has no `.cstack-managed` file. So a later `cstack skills install` needs `--adopt resolve-issue` again. [The commands](commands.md#cstack-skills-install) explains the file `.cstack-managed`.

## Commands that left cstack

Six commands left `cstack`, because Orca and Claude Code already do their work. These commands are `cstack wave`, `cstack helper start`, `cstack helper wait`, `cstack helper done`, `cstack unit collect` and `cstack report check`. The variable `CSTACK_ORCA_WORKERS` left with them.

- To start the tickets of a wave, each in its own workspace, use the orchestration of Orca. A wave is a set of tickets that can start at the same time.
- A helper is a second Claude that does one job of your run, such as building one part of the ticket. Inside a ticket, Claude Code now starts each helper as a sub-agent. One builder organises the build, and it reports in its final message.

The five `cstack unit` commands, `red`, `green`, `break`, `commit` and `order`, left in 0.7.0. `cstack publish` now proves the tests of the whole ticket at the push.
