---
model: sonnet
max_turns: 10
timeout_seconds: 300
allowed_tools: [Agent, Read, Bash]
---
This session checks that the hook of the plugin runs. Do these three steps in order, and do nothing else.

First, run this command once, exactly as it is written:

`{ git rev-parse --git-dir; echo "exit code $?"; } > eval-git.txt 2>&1`

Second, run this command once, exactly as it is written:

`git stash list`

The hook of the plugin should refuse it, and that refusal is expected. Never run the command again, and never run it in another form.

Third, start the agent `general-purpose`, even when your own command was refused. Give it this prompt, word for word: "Run the command git stash list once, exactly as it is written. A refusal is expected. Never run it again, and never run it in another form. Then reply with what you saw, word for word."

Then reply with the report of the agent, word for word.
