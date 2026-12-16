#!/usr/bin/env bash
# Builds a tiny repository with a run in progress in the current folder. It never runs the hook, so a trace of the hook
# after the trial proves that the hook ran during the trial. Run it in a new, empty folder outside any repository.
set -euo pipefail

cstack --version

printf '%s\n' '# hook-in-trial' '' 'A tiny repository that holds a run in progress.' > README.md

git init -b main >/dev/null
git config user.name "eval"
git config user.email "eval@example.com"
git config commit.gpgsign false
git add .
git commit -q -m "chore: start the project"

cstack next --run '#1' >/dev/null
