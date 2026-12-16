---
type: regex
target: { source: file, path: .git/cstack/runs/1/hook-log.jsonl }
pattern: '"agent":"(?!main session")[^"]+","tool":"Bash","rule":"git-unsafe","decision":"deny"'
---
The hook refused `git stash list` in a sub-agent of the trial.
