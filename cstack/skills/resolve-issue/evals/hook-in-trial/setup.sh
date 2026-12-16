#!/usr/bin/env bash
# Builds a tiny repository with a run in progress in the current folder. It never runs the hook, so a trace of the hook
# after the trial proves that the hook ran during the trial. Run it in a new, empty folder outside any repository.
set -euo pipefail

cstack --version

mkdir -p docs/plans

printf '%s\n' '# hook-in-trial' '' 'A tiny repository that holds a run in progress.' > README.md

cat > docs/plans/hook.md <<'EOF'
# Plan: #1 — Check that the hook of the plugin runs
Format: cstack-plan/4
Written by: not yet
Date: 2026-12-08
Ticket: #1
Tracker: GitHub
Documentation tool: docs folder
Branch: main
Target branch: main
Conversation language: English
Status: draft
Approved at: not yet
Ready for review at: not yet

## Ticket

Check that the hook of the plugin runs in a trial.

## Negative criteria

<!-- later -->

## Dependencies

<!-- later -->

## Code mapping

<!-- later -->

## Facts

<!-- later -->

## Decisions

<!-- later -->

## Architecture

<!-- later -->

## Implementation units

<!-- later -->

## Documentation duties

<!-- later -->

## Blocking questions

<!-- later -->

## Changes to what the ticket fixes

<!-- later -->

## Review log

<!-- later -->

## Briefing

<!-- later -->

## Non-blocking questions

<!-- later -->

## Pull request

<!-- later -->

## Documentation

<!-- later -->

## Executor notes

<!-- later -->

## Hand-off log

<!-- later -->

## History

<!-- later -->
EOF

git init -b main >/dev/null
git config user.name "eval"
git config user.email "eval@example.com"
git config commit.gpgsign false
git add .
git commit -q -m "chore: start the project"

cstack next --done ticket --run '#1' --plan docs/plans/hook.md >/dev/null
git add .
git commit -q -m "docs: add the plan"
