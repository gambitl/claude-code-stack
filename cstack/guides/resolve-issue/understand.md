# Phase `understand`: read the ticket and write the page

In this phase you read the ticket and the code, and you write the page of the run.

## Read the ticket

Read the ticket with `cstack tracker read '<key>' --tracker <name>`. The conventions file says which tracker the team uses. The name is `jira`, `linear`, `github` or `gitlab`. The key is `ABC-12` on Jira and Linear, and `'#12'`, `12` or the issue link on GitHub and GitLab.

Its answer holds only the key, title, body, link, state and blockers. Read the labels, parent, comments, relations and branch name with the tracker's own tool. Read the tickets that this one links to in the same way, once and in full. An open blocker that the ticket needs makes it blocked.

## Check a hand-written ticket

A ticket from the `create-tickets` skill has the headings `## Why this matters (plain language)`, `## Where things are today (read first)`, `## Scope` and `## Acceptance (TDD)`, and a footer line with its size. If one is missing, start a fresh sub-agent. Ask it to reshape the ticket into these sections, to quote the original wording, and to mark each section that it had to guess.

If a section is still missing, or the sub-agent had any doubt, the ticket is blocked. Do not fill the gaps yourself. Front-end work with no approved design is blocked too.

## A blocked ticket

A blocked ticket is a stop. Pipe your question into `cstack report submit question --topic blocked --run <run name>`. Say what is missing or unclear, and ask the user to fix the ticket in the tracker. When this session is an Orca worker, send the question to the coordinator as `cstack guide coordinator-questions` says. Otherwise ask in the conversation.

If the ticket stays blocked, end the run with its retrospective, as `cstack guide deliver` says.

## Start the work

Move the ticket with `cstack tracker move '<key>' --to "in progress" --tracker <name>`. You never create a label, and a missing label never stops the run. Keep for the retrospective the command that `cstack` prints to create it.

## Explore the code

Explore through the helpers of the harness, so that your own context stays small. Start one helper for each question, such as the most similar feature, the callers of a symbol to change, or the tests around it. Launch each one as a fresh sub-agent on a faster model, such as Sonnet in Claude Code, and give this model in the call that launches it. Ask each one for files and lines, with the exact text of each line.

Look for the `WHY:` and `DECISION:` comments and the decision records that the ticket names, because a decision already taken is never a stop.

## Write the page

Read `writing.md` in the skill folder, then write the page in a folder of its own in the temporary folder of the system, named after the run, and never in the worktree. Start from `templates/page.md` in the skill folder, which explains each part.

Copy onto the page the comments of the ticket that matter, with their source, because `cstack tracker read` returns no comments. Copy the decisions of the parent project and of the CTO review block too. Keep as sourced facts only what the approach relies on.

The brief is the message that started the skill, when it sets rules for this run. Write each rule as one line under `## Rules of the brief`, ending with "(<date>, from the brief of the run)", because the builder gets nothing from the conversation. A rule of the coordinator that quotes no choice of the user ends with "(<date>, from the coordinator)". Never copy a secret. Say where to find it instead. No rule removes a stop or changes the settings file. If a rule conflicts with the ticket, the settings file or the conventions file, ask the user first.

Store the page with `cstack page save <file> --run <run name>`.

## Close the phase

Run `cstack next --done understand --run <run name>`.
