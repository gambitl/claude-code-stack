# ADR-PTP-B: Plan format version 4

Status: replaced by [ADR-ART-A](ADR-ART-A-the-page-replaces-the-plan-file.md) on 2026-12-16. It was accepted on 2026-12-14. The plan file stays in use until #263 removes it.
Ticket: https://github.com/gambitl/claude-code-stack/issues/227
Epic: https://github.com/gambitl/claude-code-stack/issues/221

## Context

Since ADR-PTP-A, `cstack publish` proves a ticket at the push. It checks that the new tests fail on the old code, and it runs the old tests. So the plan no longer needs to describe the proof of each unit.

This record replaces [ADR-RLC-A](ADR-RLC-A-plan-format-version-3.md). A plan file now starts with `Format: cstack-plan/4`.

## What version 4 removes from a unit

Version 4 removes the unit lines that described the per-unit proof. These are the `Files` line, the `Test` line, the `No test` line, the `Negative criterion` lines and the optional `Changes test` lines. The plan no longer needs them, because the push checks the tests of the whole ticket.

The approval gate also stops asking a question about each changed test. A changed old test becomes an information line in the summary and in the pull request.

## What a unit keeps

A unit keeps `- Minimum code:`, `- Refactor:`, `- Commit message:` and `- Depends on:`. It can also have the optional lines `- Design specification:`, `- Blocked:` and `- Worktree:`.

## What stays in the plan

The lines of `## Decisions` need no ending any more. The section `## Negative criteria` stays, and so does the line `No new behaviour`. The reviewers of correctness and of security check each criterion of that section.

## How older plans are read

A plan of version 3 is refused for a run. The message names the release 0.6.0, which can read it. The commands `cstack audit` and `cstack measure` still read versions 1, 2 and 3. They ignore the old unit lines.

## Going back

Suppose we decide after step 3 of the epic to go back. That means a new version 5 that restores the unit lines. It never means a return to version 3. A released format number never names two grammars.

## Consequences

- A plan of a run that 0.6.0 started cannot continue with a newer `cstack`.
- The plan is shorter, because each unit has fewer lines.
- The reviewers carry the check of the negative criteria that each unit proved before.
