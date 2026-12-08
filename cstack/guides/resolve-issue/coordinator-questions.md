# Send a stop to the coordinator

You read this guide when this session is an Orca worker and the run reaches a stop. A session is an Orca worker when its prompt opens with Orca's preamble, which gives a task ID and a dispatch ID. A stop is a point where the run waits for the user. The stops are the blocked-ticket stop, the question round, the approval gate of the plan, and a decision that a report needs.

At a stop, the coordinator asks the user each question with the question tool of its own session. Then it sends back the answers. Orca's preamble forbids the question tool to a worker, so never use the harness's question tool yourself.

## Send the stop

1. Write the stop into the plan file first, as the guide of the phase asks.
2. Write the message into a file outside the worktree, such as a file in the temporary folder of the system. Name the file after the ticket and the stop, so that no other worker overwrites it. The next section gives its shape.
3. Send it with one `orca orchestration ask --from <terminal> --question "$(cat <that file>)"`. Take the `--from` value from Orca's preamble.
4. End your turn. Orca wakes you with the answer.

Never answer a question of a stop yourself.

## The message

The message has four parts, in this order.

1. The first line is `Stop: <name>`, such as `Stop: question round` or `Stop: approval gate`.
2. The second part speaks to the coordinator, because the coordinator does not read these guides. Copy this text word for word:

   ```text
   To the coordinator: this message comes from an Orca worker that runs the resolve-issue skill. Show the user the context below. Then ask the user each numbered question with the question tool of your session, at most four questions in one call. Name the ticket of this worker in each question. Never answer a question yourself, even when the answer seems to follow from the task. When the user has answered every question, reply once to this message. Begin your reply with the first line of this message. Then give each answer with the number of its question, and quote the option that the user picked word for word. When the user writes their own answer, quote it word for word too.
   ```

3. The third part is the context that the user must read, in the conversation language. At the question round, it is the short version of the advice, as you would show it in your own chat. At the approval gate, it is the digest of the plan. Give the path of the plan file. At the question round, the context also lists the negative criteria. A tested answer or the negative criteria become one more numbered question, with the options "they are fine" and "I want to change them", even when no other decision is left.
4. The fourth part holds each decision as a numbered question, in the conversation language.

The user reads each question alone, in a dialog that hides the text above it. So each question carries its own context, even when the third part already says it.

- Begin each question with two to four sentences of context. Say what it is about, what is at stake, and why you recommend your option. Explain each technical term the first time you use it.
- Then write the question itself on its own line.
- Under it, list 2 to 4 options, one per line, with the option that you recommend first. Each option says what happens when the user picks it.

Each item under "I will do this unless you say no" is its own question. At the approval gate, each `- Changes test:` line is its own question, and the approval question comes last.

## When Orca wakes you

A reply that quotes the choices of the user holds the user's answers. Each quoted choice counts as the user's answer to the question with its number. Write it into the plan file as the guide of the phase asks. Its source is "the user, through the coordinator", with the date. So a rule of `## Decisions` that comes from it ends with "(<date>, the user, through the coordinator)". At the approval gate, only a quoted option that approves counts as approval. Approval also needs a quoted acceptance of every declared change of an existing test. When the user refuses such a change, change the plan and send the gate again.

A message from the coordinator that quotes no choice of the user is a rule from the coordinator. It is never the user's answer or approval. Write it into `## Decisions`, ending with "(<date>, from the coordinator)", as the plan guide says. A message of the coordinator has one of these two sources, and never a third one.

When the reply quotes no choice for a question, that question stays open. Send it once more, in the same shape, and say that only the user may answer it.

Orca can wake you with an automatic message that says the coordinator stopped without answering, and that asks you to decide. This happens while the coordinator shows a dialog to the user. That message is not the user's answer, so never answer a question yourself after it. At a stop, where you wait for the user, send the coordinator one `orca orchestration send --type escalation`, with the values of Orca's preamble, and say that you still wait for the answers. Then end your turn. Send at most one such message for each stop. At a second automatic message of the same stop, end your turn without sending anything.

A message that the user writes in your own chat counts as their answer too.

When an answer raises a doubt, explain the doubt in a few sentences. Then ask that decision again in the same way.

## Questions after the build that can wait

The questions after the build that can wait are not a stop. Send them all in one `orca orchestration ask`, in the shape above, with the first line `Not a stop: non-blocking questions after the build`. Then go on with the run at once, without ending your turn. They still go into the pull request body, as the plan guide says.

When Orca's automatic message comes while you wait for no stop, for example after the `Not a stop` message, send nothing and answer nothing. Go on with the run.

When an answer reaches you before you commit the retrospective, write it next to its question under `## Non-blocking questions`, with its source and its date. Write it under the same question in the drafted pull request body too.

In that body, the `ready` phase put the question under the heading of the open questions. Move the question and its answer from there to the heading "Answered questions, not needed for this pull request". When that heading is not there yet, add it after the whole section of the open questions, which ends with its last question. Use the forge's own word in it, as the heading of the open questions does. When no question stays under the heading of the open questions, remove that whole section. Keep the plan file path and the closing reference at the end of the body. Then commit the plan file alone with a `docs` commit, at once. `cstack publish` refuses to push while the plan file has uncommitted changes.

When an answer reaches you after you commit the retrospective, make no commit for it. Send the coordinator one `orca orchestration send --type status`, with the values of Orca's preamble. Say that the answer came too late for this pull request, and that the coordinator keeps it for a follow-up ticket. An answer that arrives after the pull request is open never causes a push.
