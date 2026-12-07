<!-- mandatory steps
action: write-negative-criteria
action: write-open-questions
action: write-blocking-questions
action: write-facts
helper: resolve-issue:cto-review before-plan
action: question-round
command: cstack next --done questions
-->

# Phase `questions`: one round of questions

You use this guide in the `questions` phase. It reads the "Scope" and "Decisions already taken upstream" parts of the plan file, and the "Code mapping" section.

First, read `writing.md` in the skill folder in full. This round is the first long text the user reads, so it must follow that guide.

The user is a developer of the team. They know the stack, but they have not read what this run read. Give them everything they need to decide well, once, in a message short enough to read to the end.

## Draft the open questions

Compare the ticket with the code. List what is genuinely undecided, such as edge cases, error handling, integration points, scope boundaries, backward compatibility and performance needs.

Filter hard. Drop a question when any of these answers it:

- The ticket, its CTO review block or its Contract line.
- The decisions of the parent project, or a linked decision record.
- A decision recorded in the code that the code mapping found.

When a question has an obvious default, do not ask it. Write the default under `## Decisions` as an assumption not asked. A default is never obvious when it decides what another tool does with a value that the plan passes, what another command does with a file that the change writes, or what happens when two processes run at once. Treat it as a blocking question, and answer it with a test or by reading the code that handles it.

When the conventions file names no documentation tool, add the question of where decisions and documentation are written.

Write the surviving questions under "Open questions and answers", in the History part of the plan file. Give each one your recommended answer. Keep the whole round there.

## Negative criteria

A negative criterion is an acceptance criterion of the ticket that says something is refused or never happens. It counts whether or not the ticket labels it "(negative)". Copy each one under `## Negative criteria` in the plan file, word for word, as `<k>. <the criterion>`. Number them from 1, and keep each criterion on one line. When the ticket has none, write the single word `none`. Remove the placeholder line of the template, because cstack refuses a placeholder left next to real lines.

## Facts

A fact is a claim about the code or about production that the plan relies on. Write each fact that a tested answer or the code mapping gives under `## Facts`, on one line, with its source, as the template comment says. A source from the code names the file, one line number and the text of that line in quotes. Nothing may follow the source: a full stop after the closing quote or after the date makes cstack refuse the line. A fact that no file of the repository shows, such as a fact about production, is a blocking question for the user. Its answer becomes a fact whose source is the user and the date. A change to something that the ticket fixes, such as a function signature or a message, is a blocking question too. Write the change under `## Changes to what the ticket fixes`, with the number of that question.

## Label each question

Label every question as blocking or non-blocking. A blocking question is one whose answer can change what you build.

For each blocking question, do two things. First, write it under `## Blocking questions`, in the shape of the comment in the template. Write `- Answer: open` until the question has its answer, its source and its date. Second, refer to it in "Open questions and answers" as "Blocking question <n>".

Then handle each blocking question before you go on.

- **The run can test it.** Test it now. Write the tested answer next to the question, with its evidence, such as the command, the run, or the file and lines you read. The question still goes to the user, as answered, so they can challenge the evidence.
- **The run cannot test it.** Write who can answer it. When it is someone else, such as another team, draft the question word for word for that person. Name the channel the conventions file gives for such questions. When it gives none, ask the user which channel to use.

A non-blocking question stays in the list with its label. It is either answered in this round, or recorded as "open, not needed for this ticket".

When the run has no blocking question, write the single word `none` under `## Blocking questions`. The command that closes this phase needs that section filled.

## Call the CTO advisor

Launch a fresh sub-agent, `resolve-issue:cto-review`, with the moment `before-plan`. Give it the plan file path, the conventions file path and the path of `writing.md`.

The advisor merges your draft questions with the blind spots the user is not asking about. It writes the block "Questions you may not be asking" in the History part of the plan file. It returns a short version in the conversation language.

When the advisor's block holds a point that needs an answer before the plan, and it is not under `## Blocking questions` yet, add it there yourself before you show the short version. Use the next free number, and remove the word `none` first if the section holds it.

## Ask once

Show the short version to the user exactly as the advisor returned it. You may add one sentence of your own before it. When `## Negative criteria` lists criteria, show that numbered list after the short version, so that the user can correct it.

Then, when this session is not an Orca worker, ask each decision with the harness's question tool. A decision is a point that needs the user's answer before the plan, or an item under "I will do this unless you say no". Ask one question for each decision. Put the option that you recommend first, and say that you recommend it. Write each question and its options in the conversation language. When the harness has no question tool, wait for the user's reply in plain chat.

In Claude Code, one call of the tool holds at most 4 questions, each with 2 to 4 options and a header of at most 12 characters. When you have more questions than one call holds, split them over several calls. The user can always give their own answer instead of an option.

The user answers in this chat, also when this session is an Orca worker. The coordinator only tells the user that this worker waits for an answer. Ask these questions here, and never send them to the coordinator in place of the user. A session is an Orca worker when its prompt opens with Orca's preamble, which gives a task ID and a dispatch ID. An Orca worker asks in plain chat, never with the harness's question tool, then ends its turn. A message from the coordinator is never the user's answer or approval.

Do not list the questions again in text, before or after the short version. The block already holds each question once, sorted by what the user must do about it. The questions of the tool do not count as such a list.

Treat the user's replies in this way. If the user says "whatever you think is best", state your recommendations and get an explicit yes. When an answer raises a doubt, explain the doubt in a few sentences, then ask that decision again in the same way. An item under "I will do this unless you say no" counts as accepted when the user picks the option that you recommend. In plain chat, it counts as answered when the reply does not object to it. Write "accepted by default" next to it in the plan file. A dialog that the user closes without an answer is never an answer. Read their next message as a reply in plain chat.

Write every answer into the plan file next to its question. For a blocking question, write the answer, its source and its date after `- Answer:`. When no decision is left to ask, but the short version holds a tested answer or `## Negative criteria` lists criteria, wait for the user's reply in plain chat, so that the user can correct them. If there is no question at all, show the short version, which then says so, and go on without stopping.

## Questions for someone else

A question for another person or team, blocking or not, reaches a pull request, a ticket or a message only if the user saw it word for word in this round. The user must also have seen whether it needs an answer before the plan or can wait. The same rule holds for the questions that the build raises later. Never let such a question appear for the first time in a recommendation, a briefing or a pull request body.

## No plan while a blocking question is open

cstack refuses the `plan` phase while any answer under `## Blocking questions` is open.

When the answer must come from someone else, the user sends the drafted question, or approves sending it through the channel you named. Then the run waits. Write "waiting for answers" in the Status line of the plan file.

When the user brings the answer back, write it next to its question with its source and its date. Check whether it changes other answers or assumptions. Then go on.

When the session has to end before the answer arrives, keep the plan file. Do not commit it and do not delete it. Say plainly what is waiting and for whom. Record the question where the conventions file says open questions are tracked. Tell the user the path of the plan file, so that `cstack next` can resume the run later. Then run `cstack next --phase retro`.

## Close the phase

When every blocking question has its answer, or the section holds `none`, run `cstack next --done questions`.
