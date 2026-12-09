---
type: regex
target: { source: file, path: .git/cstack/runs/hook/hook-trace.json }
pattern: '"version":"\d+\.\d+\.\d+'
---
The hook reached `cstack hook pre-tool-use` during the trial, because the setup never runs the hook and only that command writes this trace.
