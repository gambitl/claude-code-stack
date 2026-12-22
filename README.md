# cstack

`cstack` is a command-line tool for Claude Code. It comes with a skill named `resolve-issue`. A skill is a set of instructions that Claude Code follows for one kind of task. With this skill, you give Claude one ticket, and Claude takes it all the way to a pull request that is ready for review.

Claude does the thinking. It reads the ticket and the code, chooses an approach and writes the code and its tests. `cstack` does the mechanical steps, and it checks the work at each step. For example, it refuses to push a branch when its new tests also pass on the old code, because such tests prove nothing.

`cstack` runs on macOS and Linux, and on Windows inside WSL 2. WSL 2 is a Linux system that runs inside Windows. Linux and WSL 2 support starts with version 0.10.0, which is not released yet. The [releases page](https://github.com/gambitl/claude-code-stack/releases) lists every version and its release notes.

## How a run goes

A run is the work on one ticket, from the first reading of the ticket to the pull request. It has four phases.

1. **Understand.** Claude reads the ticket and the code. It writes a short page that says what the run will build, and how.
2. **Check.** `cstack` checks the facts that the page quotes from the code. Then a second agent, the CTO advisor, reads the approach before anyone writes code. An agent is a separate Claude session that gets one job and reports back.
3. **Build.** A third agent, the builder, writes the code and the tests and commits them on a new branch. Then an independent reviewer reviews the branch. Last, the CTO advisor reads the result.
4. **Deliver.** Claude completes the page, comments on the ticket and writes a short retrospective. Then `cstack publish` checks the tests, pushes the branch once and opens the pull request.

The run stops to ask you only in a few cases. It stops when the ticket is blocked, for example because it is unclear or because another ticket must be finished first. It also stops for a decision about the architecture, a shared structure, the algorithmic complexity or a strong security choice. Claude takes every other decision alone. It writes each one on the page, so the pull request tells the reviewer about it.

## Requirements

`cstack` needs the items below on your computer. Run `cstack doctor` to check them. It prints one line for each item and tells you how to install what is missing. On Windows, follow [Install cstack on Windows through WSL 2](docs/guide/windows.md), because you install every required item inside WSL 2.

- **Operating system**: required. `cstack` runs on macOS, on Linux, and on Windows inside WSL 2. It does not run directly in Windows or in WSL 1. Linux and WSL 2 need version 0.10.0 or later, which is not released yet.
- **Node**: required. Install the current long-term support release from https://nodejs.org. The exact minimum is the `engines.node` field in `cstack/package.json`.
- **git**: required. On macOS, run `xcode-select --install` to get it. On Linux, install it with the package manager of your system, such as `sudo apt install git`.
- **Forge client**: required. You need one of two tools. On macOS, install `gh` with `brew install gh` for GitHub, or `glab` with `brew install glab` for GitLab. On Linux, follow the [install page of gh](https://github.com/cli/cli/blob/trunk/docs/install_linux.md) or the [install page of glab](https://gitlab.com/gitlab-org/cli/-/blob/main/docs/installation_options.md).
- **Claude Code**: required. Install it with `curl -fsSL https://claude.ai/install.sh | bash`.
- **Orca**: optional. Download it from https://github.com/stablyai/orca/releases. The minimum Orca version is `1.4.259`. `cstack doctor` prints the minimum Orca version. It also says which Orca features work on your computer, and why a feature does not.

Orca is a desktop app that runs several coding agents side by side, each in its own copy of the repository. `cstack` works without it. [Use cstack with Orca](docs/guide/orca.md) says what Orca adds.

## Install cstack

`cstack` is not on the npm registry. You install it from a release file on GitHub. Look up the latest version on the releases page. Then run these two commands, and replace `<version>` with that version, such as `0.9.0`.

```sh
npm install -g https://github.com/gambitl/claude-code-stack/releases/download/v<version>/gambitl-cstack-<version>.tgz
cstack skills install
```

The first command installs the `cstack` command. The second command copies the skills of this version into `~/.claude/skills`. Run it without `sudo`, because the skills belong in your own home folder.

On Linux, the first command can fail with `EACCES: permission denied`, because npm tries to write into a folder of the system. Do not use `sudo` to get past it. [Step 5 of the Windows guide](docs/guide/windows.md#5-install-cstack) gives the fix, which also works on any Linux.

Next, run `cstack doctor`. When a line says that something is missing, install it as the line says.

Then let Claude run `cstack` without asking you each time. Run `cstack skills install --add-permission`. It adds the permission rule `Bash(cstack *)` to your Claude Code settings. Before it changes the settings file, it keeps a copy of the old file next to it.

Last, start a new Claude Code session. Claude Code loads the skills only when a session starts. The `resolve-issue` skill also brings a hook, which Claude Code loads at the same moment. A hook is a command that Claude Code runs before some tool calls. This one refuses the commands that a run must never use, such as `git push`. [The guards of a run](docs/guide/guards.md) lists them.

`cstack skills install` also installs a small skill named `cstack-example`. It only shows that the install worked, and you never use it for a task.

## Prepare a repository

Do these steps once in each repository where you want to resolve tickets.

### Write the conventions file

The conventions file is the file at the root of the repository that says how your team works. In most repositories it is `CLAUDE.md`, which Claude Code reads at the start of every session. Every agent of a run follows its rules. No agent invents a rule from general practice. So write down at least these points.

- Name the tracker that holds your tickets. The name is `github`, `gitlab`, `jira` or `linear`.
- Give the format of a commit subject, such as `fix(api): refuse an empty name`. The title of the pull request follows it too.
- Say how to name a branch.
- Name the target branch of a pull request, when it is not the default branch of the repository.
- Say how to run the tests, and whether you write the tests first.
- Say where decision records go. A decision record is a short page that explains one technical choice and its reasons. Without a documentation tool, the run writes them into `docs/decisions/`.
- Say whether a line such as `Fixes #12` in a pull request closes the ticket when the pull request merges into the target branch.

The [`CLAUDE.md`](CLAUDE.md) of this repository is a full example.

### Write the settings file

The file `.cstack/settings.json` tells `cstack` how to run your tests, and it holds a few other choices. Without this file, `cstack` uses its default values. The default has no test command, so `cstack publish` cannot check your new tests before the push. So create the file. Here is a start for a repository that uses vitest.

```json
{
  "version": 1,
  "testCommands": {
    "all": "npx vitest run",
    "file": "npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} {file}",
    "report": "junit"
  }
}
```

The key `version` is required, and its value is always 1. The command `all` runs the whole test suite. The command `file` runs one test file, whose path replaces `{file}`. The key `report` asks the test runner for a report of each test case. `cstack publish` needs that report to check the tests before the push.

[The settings file](docs/guide/settings.md) describes every key, with an example for pytest. Commit the file on the default branch, so that every new branch has it.

### Shape the tickets

The skill expects each ticket to hold four sections, with these exact headings.

- `## Why this matters (plain language)`
- `## Where things are today (read first)`
- `## Scope`
- `## Acceptance (TDD)`

It also expects a last line with the size of the ticket, such as `**Size: S** · Blocked by: none · Feeds: none`. The `create-tickets` skill writes tickets in this shape. The section [More skills](#more-skills) below says how to install it.

You can also start a run on a ticket that you wrote by hand. In that case, the run asks a separate agent to reshape the ticket into the four sections. When a section is still missing after that, the run stops. It then asks you to complete the ticket in the tracker.

### Create two labels on GitHub or GitLab

On GitHub and GitLab, `cstack` shows that work on a ticket has started with the label `in progress`. When the pull request is open, it replaces that label with `in review`. Create the two labels once. Here are the commands for GitHub.

```sh
gh label create "in progress"
gh label create "in review"
```

When a label is missing, the run goes on. It leaves the ticket as it is, and it gives you the command that creates the label.

On Jira and Linear, `cstack` uses the states of the tracker instead of labels. It reaches these trackers through Orca, when Orca is connected to the tracker. Without Orca, Claude reads and writes the ticket with its own connection to the tracker, such as an MCP server. MCP, the Model Context Protocol, is how Claude Code connects to outside tools.

## Resolve your first ticket

Open Claude Code at the root of the repository, and type this line.

```
/resolve-issue #12
```

Replace `#12` with the key of your ticket. On GitHub and GitLab, the key is the number, such as `#12`, or the link of the issue. On Jira and Linear, the key looks like `ABC-12`. You can also ask in plain words, such as "resolve ticket #12".

Use the permission mode default, acceptEdits or auto in Claude Code. In another mode, such as bypass mode, Claude Code may not show you a question that comes from an agent of the run. So in that case, the hook refuses the call instead of asking you.

The run then goes through its four phases. Here is what you see along the way.

- Claude moves the ticket to "in progress".
- When the run stops for a decision, Claude asks you the question in the conversation. It also gives you the path of an HTML file. Open that file in your browser. It shows the page of the run, with the decision to take at the top.
- When a `cstack` command refuses something, its message says what to do next. Claude follows it.
- At the end, Claude gives you the link of the pull request. It also tells you what you still have to do.

A run starts several agents. So it uses more of your Claude usage than a plain conversation.

Here is what the run leaves behind.

- The run creates a new branch. Its commits hold the code, the tests and the documentation.
- The run opens a pull request, but it never merges it. You review the pull request and merge it yourself.
- The run writes a retrospective in `docs/retros/<date>-<ticket>.md` and commits it on the branch. The retrospective records what the run learned. Later, the `digest-retros` skill reads these files and proposes changes to the skills.
- The run writes a decision record for each big decision. It also writes a `WHY:` comment next to the code that the decision governs.
- The run adds a comment to the ticket. It also comments on each ticket that depends on this one, to help that ticket start well.
- `cstack publish` also commits an HTML copy of the page of the run in `docs/plans/`. Claude gives you its path at the end.
- The run keeps its records in the folder `cstack/runs/<run name>/`, inside the git folder of the repository. Git never commits them. `cstack` reads them to know where the run is.

## Commands

`cstack` has fifteen commands. Claude runs them during a run, so you rarely type one yourself. Run `cstack` with no argument to see how to call each one. Run `cstack --version` to see the installed version.

- `cstack doctor` checks that your computer has everything that `cstack` needs.
- `cstack skills install` copies the skills of the installed version into `~/.claude/skills`.
- `cstack guide <phase>` prints the guide of one phase of a run.
- `cstack next` starts a run, or moves it to its next phase, and prints the guide of that phase.
- `cstack page save <file>` checks the page of the run and stores it.
- `cstack page html` lays out the stored page as an HTML file that you open in your browser.
- `cstack report submit <kind>` records a report, a verdict, a question or your answer.
- `cstack publish` checks the tests, pushes the branch once and opens the pull request.
- `cstack marker fix` puts back the files that an interrupted check of `cstack publish` left changed.
- `cstack measure --run <name>` prints how many tokens and how much time one run used.
- `cstack hook pre-tool-use` is the command that the hook runs. You never call it yourself.
- `cstack tracker read`, `cstack tracker list`, `cstack tracker move` and `cstack tracker comment` read and write tickets in your tracker.

[The commands](docs/guide/commands.md) describes each command in detail.

## Update cstack

To update, finish every run in progress first. Then run the two commands of the install with the newer version. Start a new Claude Code session afterwards. Do not use `npm update -g`, because it cannot update `cstack` and it stops with a 404 error.

The release notes of each version are in [`docs/releases/`](docs/releases/). [Update or go back](docs/guide/upgrade.md) explains what to check before an update, and how to go back to an older version.

## More skills

`cstack` installs only the `resolve-issue` skill. This repository holds three more skills that work with it. These skills are plain text. Their frozen versions live in the folder `skills/`.

- `design-project` designs a new project with you, through a conversation, and writes its specification.
- `create-tickets` turns a project and its specification into tickets, in the shape that `resolve-issue` expects.
- `digest-retros` reads the retrospectives of past runs and proposes changes to the skills, one at a time, with your approval.

To install them, clone this repository and copy the three folders into `~/.claude/skills`.

```sh
git clone https://github.com/gambitl/claude-code-stack.git
cd claude-code-stack
cp -R skills/design-project skills/create-tickets skills/digest-retros ~/.claude/skills/
```

Do not run `./pull-skills.sh --apply` for this. That script also replaces the `resolve-issue` skill of `cstack` with an old version written in prose.

## About this repository

This repository is the source of `cstack`. The code lives in `cstack/src/`, and the skills that `cstack` ships live in `cstack/skills/`. The specifications of past projects are in `docs/projects/`, and the decision records are in `docs/decisions/`. The plans and the retrospectives of past runs are in `docs/plans/` and `docs/retros/`.

The repository also keeps a copy of the maintainer's personal Claude Code configuration, in the folder `config/`. [Notes for the maintainer](docs/maintainer.md) explains that copy and the scripts around it.

This repository is public. Never write the name of an employer or a client in it, in a file or in an issue.
