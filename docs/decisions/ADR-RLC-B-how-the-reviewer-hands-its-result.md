# ADR-RLC-B: How the independent reviewer hands its result to the run

Status: accepted, 2026-12-09.
Ticket: https://github.com/gambitl/claude-code-stack/issues/166
Epic: https://github.com/gambitl/claude-code-stack/issues/160

## Context

Near the end of a run, a fresh agent reads the finished branch. This is the independent reviewer. It runs the tests, fixes what it must, and sends a report to the executor, the helper that runs the later phases.

In the runs of #104 and #134, the reviewer ended its turn while its tests still ran in the background. Its report then reached the main conversation, not the executor. The executor had to be started again by hand. This happened three times in #134. A sentence in the prompt of the reviewer asked it to wait for its tests, but a sentence can be skipped.

`cstack` cannot see the sub-agents of the harness. It can only keep what they submit to it.

## Options

1. **Keep today's message alone.** The reviewer answers with a message, and the prompt asks it to wait for its tests. This costs nothing, but it is the setup that failed three times.
2. **Save a report.** The reviewer submits its report to `cstack`, which saves it in the run folder. The executor can read it when the message is lost. The tests still depend on the reviewer, so a run can close without a passing test run.
3. **Save a report, and run the tests in the same command.** The reviewer submits its report. `cstack` saves it, runs the whole test suite in the foreground, and saves the result. The close of the phase needs both.

## Choice

We chose the third option.

The reviewer submits through a new kind of `cstack report submit`, named `independent-review`. We did not add a new command, because the command already reads a report from standard input and saves it in the run folder. Only this kind reads the settings and runs tests.

One submit saves two records in the reports folder. The first holds the report text and the hash of `HEAD`, and it is saved before the tests start. The second adds the test run. If the reviewer stops during the tests, the text of the report is still saved.

The tests run with the `all` test command of the settings, and they stop after nine minutes. A run that reaches the limit counts as a failing run. A run also fails when the tests change a file of the worktree. The command refuses to start while the worktree holds a change other than the plan file.

When the settings have no `testCommands`, the command saves the report alone and says so, as `cstack publish` does.

`cstack next --done independent-review` needs the `Independent review:` line of the "Review log", and a saved report with a passing run. The run counts only while no file other than the plan file has changed between its commit and `HEAD`. The executor commits the plan file after the review, so the plan file is the one allowed change.

The same command serves a reviewer that is not Claude. The guide gives it to every reviewer.

## Reasons

- The reviewer can no longer end its turn while the tests run, because the tests run inside its call.
- A lost message no longer costs a manual restart. The executor opens the saved report with the Read tool.
- The close of the phase proves the tests passed on the current code, with a check, not with a sentence of a prompt.

## Consequences

- `cstack` cannot tell who submits a report. Anyone who can run the command can save one, and the hook that guards the run records is the only protection.
- A reviewer must give its shell call a time limit longer than the test suite. The prompt says so, and it names no number of minutes.
- The kind `independent-review` is not an executor kind, so `cstack/skills/resolve-issue/agents/executor.md` still names four kinds.
- A repository with no `testCommands` closes the phase with the report alone.
- The sentence of proposal 6 of the digest of 2026-12-04 is gone from the prompt of the reviewer.
