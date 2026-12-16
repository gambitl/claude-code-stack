---
name: resolve-issue
description: Take one ticket, from any tracker (Linear, Jira, GitLab, GitHub), all the way to a merge-ready pull request, then document the outcome in the ticket, its dependent tickets and the team's documentation tool. Use it whenever the user gives a ticket id or URL and asks to "resolve", "implement", "take", "start" or "work on" it.
argument-hint: ticket id or URL
---

# Resolve Issue

You are taking one ticket all the way to a pull request or merge request that is ready to review. The user has provided: $ARGUMENTS

The tool `cstack` does every mechanical step. You do the thinking.

## How a run goes

A run has four phases. In the understand phase, you read the ticket and the code, and you write the page. In the check phase, `cstack` checks the facts of the page, and the CTO advisor reads the approach before any code. In the build phase, one builder builds the ticket, then an independent reviewer and the CTO advisor read the result. In the deliver phase, you complete the page, write the retrospective, and run `cstack publish`.

1. Read the conventions file first.
2. Run `cstack next --run '<key>'`, with the key of the ticket and never a link. It prints the settings and the guide of the phase.
3. Follow that guide. At its end, run the `cstack next` command that it gives. It prints the next guide.
4. Never read a guide ahead. Never do by hand a step that a `cstack` command does.

The line `Run:` of `cstack next` gives the run name, which the guides write as `<run name>`. To print a guide again, run `cstack guide <phase>`.

## Exit codes

Exit code `1` means the command refused. Fix the cause as the message says, and never work around a refusal. Code `2` means the command line is wrong, and `3` means an input is invalid. Code `4` means a tool is missing, so tell the user what to install. Code `5` means a tool failed, so try once more, then report the problem.

If `cstack` is missing, say so, give this install command and stop: `npm install -g https://github.com/gambitl/claude-code-stack/releases/download/v<version>/gambitl-cstack-<version>.tgz`. Use the latest release as the version.

## Settings

`cstack next` prints the values of `.cstack/settings.json` above each guide. These values win over any default that a guide gives.

## Vocabulary

- **The conventions file**: the file at the repository root that says how the team works, such as `CLAUDE.md`.
- **The page**: the short markdown text that holds the approach of the run. Every agent of the run reads it, and only `cstack page save` stores it.
- **The run state**: the file that only `cstack` writes. It holds the verdicts, the stops and the answers.
- **A stop**: a moment when the run waits for the answer of the user.

## Helpers and writing

Launch helpers as named agents, such as `resolve-issue:cto-review`, and pass no model, because the header of the prompt decides.

Follow the user's language in the conversation, and write every record in the records language that `cstack next` prints. Write like a colleague at their desk, with the outcome first. A guide tells you when to read `writing.md` in the skill folder.

## Stops

A run stops for the user only for a blocked ticket, or for a decision about the architecture, a shared structure, the algorithmic complexity or a strong security choice. You take every other choice alone, and you write it on the page. A decision that the ticket, its project or an earlier answer already settled is never a stop.

The stops are a blocked ticket, a verdict `stop` of the CTO advisor, an advisor that failed, a stop of the builder, and a missed stop that the advisor finds after the build. A question for a person outside the run goes on the page.

At a stop, give one short text that starts with what needs the user's judgment. Record the answer with `cstack report submit answer`.
