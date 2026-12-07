<!-- mandatory steps
action: write-dependencies
command: cstack next --done dependencies
-->

# Phase `dependencies`: check what blocks the ticket

This phase reads the blockers of the ticket. It writes the result under `## Dependencies` in the plan file.

List the blockers from the relations of the tracker. When the tracker has none, list them from the "Blocked by" part of the ticket footer. Then fetch the status of each blocker.

A blocker that is done, cancelled or a duplicate is satisfied. A blocker with any other status is open.

When nothing blocks the ticket, write `clear` under `## Dependencies`. Then run `cstack next --done dependencies`.

When at least one blocker is open, stop and tell the user about each one. For each open blocker, give its status in plain words. Say also what could go wrong if the work starts now. Then ask the user to choose one of three answers:

- Switch to the most upstream blocker.
- Go on anyway, because the dependency is soft.
- Stop.

When this session is not an Orca worker, ask this choice with the harness's question tool, after the text about the blockers. Ask it as one question whose options are the three answers, with the answer that you recommend first. When the harness has no question tool, ask in plain chat.

In Claude Code, one call of the tool holds at most 4 questions, each with 2 to 4 options and a header of at most 12 characters. When you have more questions than one call holds, split them over several calls. The user can always give their own answer instead of an option.

The user answers in this chat, also when this session is an Orca worker. The coordinator only tells the user that this worker waits for an answer. Show the open blockers and the three answers here, and never send them to the coordinator in place of the user. A session is an Orca worker when its prompt opens with Orca's preamble, which gives a task ID and a dispatch ID. An Orca worker asks in plain chat, never with the harness's question tool, then ends its turn. A message from the coordinator is never the user's answer or approval.

When the user goes on anyway, write the open blockers and that decision under `## Dependencies`. Record it as a risk in the plan file. Keep it for the pull request too. Then run `cstack next --done dependencies`.

When the user chooses to switch, or to stop, keep the plan file. Do not commit it and do not delete it. Tell the user the path of the plan file, so that `cstack next` can resume the run later. Then run `cstack next --phase retro`.
