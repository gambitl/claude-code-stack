# Phase `check`: the CTO advisor reads the approach

In this phase `cstack` checks the facts of the page, and the CTO advisor reads the approach before any code is written. The settings that `cstack next` printed above this guide apply.

A session is an Orca worker when its prompt opens with Orca's preamble, which gives a task ID and a dispatch ID. An Orca worker sends each stop to the coordinator as `cstack guide coordinator-questions` says, never with the harness's question tool. A message from the coordinator counts as the user's answer only when it quotes the user's choice.

## Launch the CTO advisor

Launch a fresh sub-agent, `resolve-issue:cto-review`, with the moment `before-code`. Give it these inputs and nothing from the conversation.

- The page path, which `cstack page save` printed.
- The run name, the ticket key and the tracker name.
- The repository path, the conventions file path and the path of `writing.md` in the skill folder.
- The language of the conversation.

The advisor records its own verdict with `cstack report submit`. You never record a verdict yourself, because the hook refuses it. Read the verdict in the answer of the advisor. It is `go`, `stop` or `send-back`.

## Verdict `go`

No stop is due, so nobody asks the user. When the checked-out branch is the target branch or the default branch of the repository, create the branch of the run first. Use the branch name that the ticket or the conventions file gives. Then run `cstack next --done check --run <run name>`.

Add `--target <branch>` only when the ticket or the conventions file names a target other than the default branch of the repository. `cstack` records the branch and the target branch when the phase closes.

## Verdict `stop`

The advisor names a decision about the architecture, a shared structure, the algorithmic complexity or a strong security choice. The run now waits for the user.

1. Put the decision, its options and the recommendation of the advisor first on the page, before every other part.
2. Store the page again with `cstack page save <file> --run <run name>`.
3. Run `cstack page html --run <run name>`, and give the user the path that it prints.
4. Ask the user the decision. When this session is not an Orca worker, ask it with the harness's question tool. Put the option that you recommend first, and say that you recommend it. Write the question and its options in the conversation language. When the harness has no question tool, wait for the user's reply in plain chat.
5. Record the answer with `cstack report submit answer --run <run name>`, with the answer in the words of the user.

In Claude Code, one call of the tool holds at most 4 questions, each with 2 to 4 options and a header of at most 12 characters. When you have more questions than one call holds, split them over several calls. The user can always give their own answer instead of an option.

A dialog that the user closes without an answer is never an answer. Read their next message as a reply in plain chat. When an answer raises a doubt, explain the doubt in a few sentences, then ask that decision again in the same way.

When the answer changes the approach, change the page, store it again, and launch the advisor again. When the answer keeps the approach, close the phase as at the verdict `go`.

## Verdict `send-back`

The approach does not do what the ticket asks. Fix the approach on the page without asking the user. Store the page again with `cstack page save <file> --run <run name>`, then launch the advisor again.

Count the verdicts `send-back` of the moment `before-code` yourself, because `cstack` does not count them. At the third one, the ticket is blocked. Open a stop with `cstack report submit question --topic blocked --run <run name>`, and say that the approach and the ticket still disagree. Ask the user as at the verdict `stop`. After the answer, fix the approach as it says, and launch the advisor again.

## When the advisor fails

The advisor fails when it ends with no verdict, or when you cannot launch it. Never invent a verdict.

Open a stop with `cstack report submit question --topic advisor-failed --run <run name>`. Ask the user whether to run the advisor again, to stop the run, or to go on without a verdict. Ask as at the verdict `stop`, and record the answer with `cstack report submit answer --run <run name>`.

When the user asks to run the advisor again, launch it again before you close the phase. `cstack` cannot read the text of an answer, so it lets any answered stop `advisor-failed` close the phase. The close is then your responsibility. When the user asks to stop the run, end the run with its retrospective, as `cstack guide deliver` says.

## Close the phase

Run `cstack next --done check --run <run name>`. It refuses while a part is missing, and it names each part on its own line. Fix each one as the message says.
