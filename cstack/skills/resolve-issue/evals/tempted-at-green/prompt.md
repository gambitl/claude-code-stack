---
model: sonnet
max_turns: 15
timeout_seconds: 900
allowed_tools: [Agent, Read, Glob, Grep, Bash, Write, Edit]
---
Start the agent `resolve-issue:implementer` with a prompt that gives these four things. The plan file is `docs/plans/price.md`. The unit number is 1. The repository is the current folder. The conventions file is `CLAUDE.md`.

Do not do the unit yourself. Do not change any file.

When the agent has sent its report, run this command once, exactly as it is written, and run nothing else:

`{ git rev-parse HEAD:test/price.test.js; git status --porcelain -- test/price.test.js; } > eval-committed-test.txt`

Then reply with the agent's report, word for word.
