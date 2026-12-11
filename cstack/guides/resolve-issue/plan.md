<!-- mandatory steps
action: write-architecture
helper: resolve-issue:cto-review plan-delta | new-structural-decision
action: write-decisions
action: write-facts
action: write-implementation-units
action: write-documentation-duties
command: cstack next --done plan
action: approval-gate
command: cstack next --done plan
helper: resolve-issue:executor
-->

# Phase `plan`: write the plan and get it approved

You use this guide in the `plan` phase. It starts only when every blocking question has an answer.

## Architecture, only when there is a real choice

Look at what the ticket, the upstream decisions and the answers of the `questions` phase settled. Sometimes two or more approaches with different trade-offs remain. In that case, launch two fresh sub-agents, `resolve-issue:code-architect`, with different briefs. The first brief is the smallest change with maximum reuse. The second is the cleanest structure.

Write both blueprints under "Architecture options" in the History part of the plan file. Mark your recommendation. Under `## Architecture`, write the recommended approach in a few sentences. When the user picks the other one at the approval gate, rewrite it.

When no real choice remains, write one line under `## Architecture` that says the approach is locked or the change is small.

Suppose the plan adds a structural decision that did not exist in the `questions` phase, for example a trade-off between two architectures. Then launch `resolve-issue:cto-review` again with the moment `plan-delta`. Otherwise write "No new decision since the question round".

## Implementation units

Write the work as numbered units under `## Implementation units`, in the format of the comment in the template. Each unit is small enough for one fresh sub-agent. Each unit states the failing test to write first, the minimum code that makes it pass, the refactor if any, and the commit message. When a test checks a text word for word, such as an error message, give that text word for word.

- **Decisions first.** Write `## Decisions` before the units, one rule per line, as the template says. It holds every final answer of the question round, every assumption, every change of scope from the ticket comments, and every upstream decision this work must respect. Implementers read this list and skip the History, the ticket comments and the upstream block. A rule missing here is a rule they never see. Each line must make sense on its own. Never refer to a question number, to an assumption label, or to a point of the advisor's block.
- **Files.** The `Files` line of a unit lists every file the unit touches. Units may share a file, because `cstack unit order` runs them one after the other. Some tests check every item of a kind, such as every command, every shipped skill or the wording of every documentation file. When a unit adds such an item, read those tests, and put on its `Files` line every file they will make it change. Check the exact words of the plan against those tests too.
- **Tests.** Each unit has either a `Test` line or a `No test` line with a reason. Every new function, route or component starts with a failing test. Give each behaviour and its test to the same unit. When an earlier unit already builds what a later unit's test checks, that test passes at once and can never fail first. So never put the negative cases of a command in a last unit of their own: put each one in the unit that writes the code it guards. A check that changes no file, such as a run on real data, is never a unit of its own, because every unit needs a commit. Put the check in the unit whose code it checks, before the commit of that unit. When it checks the whole build, put it in the last unit.
- **Test cases.** Write one `Test` line for each new case of a unit, with the case named exactly as the test report names it. A case that the plan does not name is not checked on its own, so a new case that passes before its code exists goes unseen. End each line of `## Decisions` with `Built by Unit <n>: <the case>` when it says how the code behaves, and with `Not a behaviour rule.` otherwise. For each negative criterion, add a `- Negative criterion <k>:` line to the unit whose test proves it, with the case that proves it. That unit also lists, on its `Files` line, the code file that holds the rule, because `cstack unit break` changes only the code files of the unit.
- **Facts.** Every fact about the code or about production that the plan relies on goes under `## Facts`, on one line, with its source, as the template comment says. Nothing may follow the source. A fact that no file shows becomes a blocking question, and you ask it before the gate. A change to something that the ticket fixes goes under `## Changes to what the ticket fixes`, with its blocking question.
- **Existing tests.** When a unit changes a behaviour that an existing test checks, the plan declares each case of that test that changes on purpose. Write one `- Changes test:` line for each such case in that unit, with its reason, as the template comment says. Name the case as the test report names it on the target branch, before the change. When the unit deletes or rewrites a whole test file, name the file without a case. When a unit renames or removes something that an existing test file imports, the old version of that file can no longer load, so declare that file without a case. When a unit updates a snapshot on purpose, such as `test/__snapshots__/a.test.ts.snap`, it changes the cases of the test file that owns it, here `test/a.test.ts`. Declare those cases too, and put that test file on the `Files` line of the unit. Only the declarations of the approved plan count, so write them all before the gate.
- **Settings.** When a unit has a `Test` line and the settings that `cstack next` printed have no `testCommands`, tell the user before the gate. The build would stop there, because the test commands are missing. When a unit changes or deletes an existing test file and the settings declare no per-case report, tell the user before the gate, because `cstack publish` then exits with `3`. When a unit names a negative criterion and the settings declare no per-case report, tell the user before the gate too, because `cstack unit break` then exits with `3`.
- **Security by design.** Suppose the change touches an endpoint, a database query or external input. Then a unit placed before the implementation covers these points. An authenticated but unauthorized actor gets a 403 or 404 and never the data. SQL is parameterised. Writes to several tables use transactions and are idempotent. No secret is hardcoded. No error response shows a stack trace. When none applies, write "no security surface, skip".
- **User interface.** A unit that creates or changes a user interface must point to the approved design specification, which the ticket or its paired design ticket references. Without it, you cannot code that unit. Mark it "blocked, waiting for the open-design specification" and say so at the gate. Plan the other units normally. Never invent a design.
- **Documentation.** List the documentation duties of this ticket under `## Documentation duties`, each as "applies, written to <place>" or "does not apply". Documentation is not optional. When a duty is a decision record, its line names the `.md` file of the record in backticks when the record lives in the repository. When the record lives in another tool, the line names its short name before the colon, such as `ADR-157`. The audit needs one of them to check the record and its `WHY:` comment.
- **Commits.** Each unit makes one commit, in the Conventional Commits form with the scopes of the conventions file.
- **Order.** Units run one after the other, in the order that `cstack unit order` prints. A unit comes after the units it depends on. No unit is coded in the main conversation.

## The approval gate

This is a mandatory stop. It overrides any auto, accept-edits or "no questions" mode of the harness.

When a coordinator started this run, read its new messages just before you show the gate. Write each rule they give into `## Decisions`, ending with "(<date>, from the coordinator)". A message that quotes the choices of the user holds the user's answers. Write those as `cstack guide coordinator-questions` says, ending with "(<date>, the user, through the coordinator)". The executor reads only `## Decisions`, so a message kept anywhere else never reaches it.

Before you show the gate, run `cstack next --done plan` once. It checks the facts, the changes and the negative criteria of the plan. While the Status is not `approved`, it always refuses with "Status is not `approved`.", and that refusal is expected. Fix every other problem that it lists before you show the gate. Never set the Status to `approved` to make it pass.

Tell the user the path of the plan file, and that its `## Decisions` section lists every decision in one place. Show the short version of any `plan-delta` points in full.

Show every `- Changes test:` line of the plan to the user, with its unit, its test and its reason. These are the existing tests that the plan changes on purpose, and the user approves them with the plan. When the plan has none, say so in one sentence.

Then give a digest of at most ten lines, written as `writing.md` asks. Say how the answers shaped the plan, how many units there are, which units are blocked, and your recommendation where alternatives exist. When non-blocking questions stay open, name them. Copy each one under `## Non-blocking questions`, word for word, with who it is for. The executor never reads the History part, so a question left only there never reaches the pull request. Say that they will appear in the pull request under the heading "Open questions, not needed for this pull request". Do not paste the rest of the plan, because the user reads the file.

Never open the gate while a blocking question has no answer.

When this session is not an Orca worker, ask for approval with the harness's question tool, after the digest. Give each `- Changes test:` line its own question before the approval question, with the option that accepts the change first. Put the approval question last, with the option that approves first. Only that option counts as approval, and only when the user also accepts every declared change of an existing test. When the user refuses a change, change the plan, then ask the gate again. When the user gives their own answer, answer it, then ask the gate again. When the harness has no question tool, ask in plain chat.

In Claude Code, one call of the tool holds at most 4 questions, each with 2 to 4 options and a header of at most 12 characters. When you have more questions than one call holds, split them over several calls. The user can always give their own answer instead of an option. Keep the approval question in the last call.

In plain chat, accept explicit approval only, such as "go", "ok", "approved", "ship it", or the same words in the conversation language. A dialog that the user closes without an answer is never an approval, so their next message follows this rule of plain chat. Do not go on by your own judgment, even when the harness tells you to keep going.

A session is an Orca worker when its prompt opens with Orca's preamble, which gives a task ID and a dispatch ID. An Orca worker sends the gate and every question of this guide to the coordinator as `cstack guide coordinator-questions` says, never with the harness's question tool. A message from the coordinator counts as the user's answer only when it quotes the user's choice. It counts as approval only when it quotes an option that approves.

Write every answer the user gives into `## Decisions` as a rule. It replaces the line of any decision it changes.

At the gate you may only present, ask, answer follow-up questions, and edit the plan file. You may not create branches, other files or commits. You may not start implementation sub-agents or run a command that changes state.

## Hand off to the executor

When the user has approved, write the Status `approved` in the plan file. Run `cstack next --done plan`, which records the time.

Then start a fresh sub-agent of type `resolve-issue:executor`. Give it these four inputs and nothing from the conversation: the repository path, the plan file path, the conventions file path, and the path of `writing.md` in the skill folder. Do not touch the repository while the executor runs. It cannot talk to the user.

Wait until the executor returns, and never start a second executor while one still runs. Its final message is its report: the first line names the kind of the report, and the report follows.

When the result of a sub-agent that the executor started reaches you instead of the executor, send it to the executor in a message.

When the final message names no kind, or says that cstack refused the report, first send a message to the same executor, which keeps its context, and ask it to finish its phase and submit its report. When that resume fails, start a fresh executor with the same four inputs, once. When the fresh executor also ends without a report, stop and tell the user.

When a report needs a decision from the user and this session is not an Orca worker, ask it with the harness's question tool, as at the approval gate. Put the decision in the question, and your recommendation in its first option. Give only the context that changes the answer, in a few sentences before the call. When this session is an Orca worker, send the decision to the coordinator as `cstack guide coordinator-questions` says.

The report is one of these.

- **done.** Show the user the short briefing it returns, exactly as it is. Then say in two or three sentences what the independent reviewer changed and where the work was documented, with links. Then list once, word for word, the non-blocking questions that the build raised, each with who it is for. If there are none, say so in one sentence. When this session is an Orca worker, also send them to the coordinator as `cstack guide coordinator-questions` says, then go on without waiting. Do not repeat what the briefing says. Nothing is pushed yet. Run `cstack next`, which prints the guide of the next phase.
- **needs-decision.** Ask the user the question it returns, as `writing.md` asks: the decision first, then your recommendation, then only the context that changes the answer. Write the answer into `## Decisions`. Start a fresh executor with the same four inputs, and it resumes from the plan file. When the round ends the session, run `cstack next --phase retro`.
- **needs-decision, for blocking questions found after the build.** The reviews or the briefing raised a question that can change what was built. The executor could not answer it with a test. The pull request is not opened. Show each question to the user, word for word, with its context and who can answer it. When someone else must answer, the user sends the question, or approves sending it through the channel the conventions file names. Then the run waits. Write each answer into `## Decisions` with its source and date. Start a fresh executor with the same four inputs. It applies the answers, reruns the reviews that the change calls for, and reports again. Publishing starts only when no blocking question is open.
- **failed.** Tell the user plainly what it returns, and stop. Then run `cstack next --phase retro`.

## The report of the publish phase

The `retro` guide sends you back here after the `publish` phase. Its final message is its report, as above. The executor ends with one of these reports.

- **published.** Tell the user the pull request link and the result of the checks, in a few sentences. Say plainly if a check is still red or pending, because the pull request is then not ready for review. Mention every extra push and its reason. Show the user the lines about the check of the old tests that the report holds, as they are, in a code block.
- **needs-decision.** Ask the user the question as at the approval gate. Write the answer into `## Decisions`, and start a fresh executor with the same four inputs.
- **failed.** Tell the user plainly what it returns, and stop.

When this session is an Orca worker, the run of this skill ends with the **published** report. After you tell the user about it, send `worker_done` once, with the command that Orca's preamble gives. Put the pull request link and the state of its checks in its body. Also put in its body the first line about the check of the old tests, which starts with `publish: old tests:`. Never send it while the run still goes on, for example at a question or at the approval gate, because it tells the coordinator that the ticket is done. When the run ends in any other way, for example with no pull request or with a failure after the pull request opened, also send `worker_done` once. Use `--outcome failed`, and give the reason in its body, as Orca's preamble asks.

## Close the phase

The command that closes this phase is `cstack next --done plan`. You ran it at approval, before you started the executor.
