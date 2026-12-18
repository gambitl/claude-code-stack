# Use cstack with Orca

Orca is a desktop app that runs several coding agents side by side. Each agent works in its own workspace, which is a second working folder of the same git repository. `cstack` works without Orca. This page says what Orca adds, and how to prepare a repository for it.

Run `cstack doctor` to see the minimum Orca version. It also says which Orca features work on your Mac, and why a feature does not.

## What Orca adds

- **Jira and Linear.** The `cstack tracker` commands reach Jira and Linear through Orca, when Orca is connected to that tracker.
- **One workspace for each ticket.** You can resolve several tickets at the same time, each in its own workspace. To start the tickets of a wave together, use the orchestration of Orca. A wave is a set of tickets that can start at the same time. `cstack tracker list --ready` lists the tickets that are ready to start. To see whether a ticket already has a workspace, run `orca reference find`.
- **Questions through a coordinator.** An Orca worker is an agent that Orca starts for another session, the coordinator. When a run is an Orca worker, it sends each question to the coordinator. That session asks you and sends your answer back. The guide `cstack guide coordinator-questions` explains this exchange.
- **A reviewer that is not Claude.** The `review` setting can name another agent, such as `codex`. The run then starts that reviewer as an Orca worker. [The settings file](settings.md#review) explains the setting.

During a run, every other helper is a sub-agent of Claude Code, and never an Orca worker. From version 0.9.0, the hook refuses the `orca` commands that start a worker during a run. [The guards of a run](guards.md#orca-workers-from-090) explains this rule.

## Set up a new workspace

A new workspace has no installed packages. So a command such as `npm ci` must run there before the first test.

`cstack` does not run that command. Orca runs it, as the setup hook of the repository. You declare the hook in a file named `orca.yaml`, at the root of the repository. Its key `scripts.setup` holds the commands to run.

Orca reads `orca.yaml` from the branch that the new workspace starts from. So a workspace that starts from a branch without the file gets no setup.

With the key `setupAgentStartupPolicy: wait-for-setup`, Orca starts the agent only after the setup succeeded. When the setup fails, the agent does not start. Orca's page about [`orca.yaml`](https://github.com/stablyai/orca/blob/main/docs/site/content/docs/model/orca-yaml.mdx) describes every key.

This repository declares `cd cstack && npm ci` as its setup hook, and its agents wait for it. Its file [`orca.yaml`](../../orca.yaml) is an example.

## Trust the setup script with care

The first time, Orca asks you to trust the setup script. On one computer, that approval trusts the whole repository. After that, Orca runs the setup of any branch without asking you, even when the branch changes `orca.yaml`.

The setup of this repository runs `npm ci`. That command runs the install scripts of `cstack/package.json`, and of the packages in `cstack/package-lock.json`. So before you open a workspace on a pull request from someone else, read its changes to `orca.yaml`, `cstack/package.json` and `cstack/package-lock.json`. You can also create that workspace with its setup skipped.

The setting **Settings → Repository** of the Orca app decides what happens to the setup. It can run by itself, ask you each time, or be skipped.

## The key `setupCommand` left

The settings file of `cstack` used to hold the key `setupCommand`, which named the command for a new workspace. Orca now runs that command, so the key left. `cstack` refuses a settings file that still holds it, and the message tells you to remove the line.
