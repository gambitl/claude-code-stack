# ADR-CCR-A: Where the action after a refusal lives

Status: accepted, 2026-12-17.
Ticket: https://github.com/gambitl/claude-code-stack/issues/296
Epic: https://github.com/gambitl/claude-code-stack/issues/294

## Context

`cstack` and its hook refuse some actions. A refusal is the moment when `cstack` stops an action and prints why. Today the guides explain what to do after most refusals. The publish guide, `deliver.md`, has one part for each exit code of `cstack publish`.

An agent can skip a guide, but it always reads the message in front of it. The guide and the messages also drift apart each time a refusal changes. Then the agent reads two texts that disagree.

We need to decide where the action after a refusal lives.

## Options

1. Keep one part of the guide for each exit code, as today. The messages print only the facts. This is simple, but the agent must have read the guide, and the two texts drift apart.
2. Put the action in the message. The guide only says to follow it. The agent reads the action at the moment it needs it, and there is one text to keep up to date.
3. Keep both, with a test that holds them in step. This keeps the duplicate text, and the test must know every sentence of both places. A test could also fail whenever a guide describes an exit code.

## Decision

We use option 2. The maintainer chose a rule in the conventions file instead of a test that fails when a guide describes an exit code. Ticket #304 adds that rule to `CLAUDE.md`.

The rule. A refusal message of `cstack` or of the hook says what happened and what to do next, in full sentences. It names the command to run when there is one. A guide or an agent prompt never describes a refusal.

The exception. A late refusal keeps a single line of prevention in the prose. A late refusal fires long after the action that broke the rule, such as a commit subject that `cstack publish` checks only at the push. The five late refusals are:

- a commit subject that does not match the pattern of the settings,
- a report that is written inside the worktree instead of outside it,
- a stray file that a command left in the worktree,
- the time limit of the test run of the independent reviewer,
- the answer of a stop that nobody recorded.

The line of `SKILL.md` about a missing `cstack` also stays. `cstack` cannot print anything when it is missing.

The limit between the commands. The messages of the commands that need `--run` may name steps of `resolve-issue`, because only this skill runs them. The messages of the `cstack tracker` commands name only generic actions, because another skill could call them. This holds for `cstack tracker comment` too, even though it takes `--run` for `--after-publish`.

## Consequences

A ticket that adds or changes a refusal changes no guide. It changes the message.

The messages grow longer. A test checks the action sentence of each rewritten message.

Nothing in the tests stops prose from coming back into a guide. Only the review does.
