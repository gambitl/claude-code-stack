# ADR-MFR-A: Results of the baseline measure

Status: accepted, 2026-12-13.
Ticket: https://github.com/gambitl/claude-code-stack/issues/218

## Context

The project "Measure a full run of the current version" is step 1 of the roadmap of `cstack`. Its specification is [`docs/projects/measure-a-full-run.md`](../projects/measure-a-full-run.md). The project measures a full run of the `resolve-issue` skill with `cstack` 0.6.0, the first release that holds epic #160. Its two runs, runs 5 and 6, are the baseline of the roadmap. Every later step compares its own two runs with them.

All six runs worked on the same comparison ticket, from the same starting commit. The comparison ticket is a private copy of a real work ticket. Runs 1 and 2 used the prose skill, which is the version of `resolve-issue` from before `cstack`. Runs 3 and 4 used `cstack` 0.3.1, and ADR-SIC-G records them. Runs 5 and 6 used `cstack` 0.6.0. They ran on 2026-12-13, one after the other.

A run is made of several agents. The main session talks with the maintainer, asks its questions about the ticket in the question round, and writes the plan. The maintainer approves the plan at the approval gate. After the approval, the executor runs the build from the plan. It hands each unit of the plan, which is one small piece of the change, to an implementer that writes its code and tests. Reviewers then check the whole change.

A special coordinator served runs 5 and 6. It is a separate Claude Code session. It started each run as an Orca worker, which is a Claude Code session that Orca starts in its own folder. It answered the questions of each run from an answer sheet. The maintainer wrote that sheet in advance, so that both runs get the same answers. The special coordinator asked the maintainer only when the sheet did not cover a question. Each run stopped after its retrospective and pushed nothing.

`cstack measure` 0.6.0 measured all six runs, from a copy of their session files. For runs 1 to 4, it gives exactly the figures of ADR-SIC-G, as #215 checked. This record gives the token and time results as figures, as the specification allows. It gives every other measure in words only.

## Results

### Tokens

At each call, Claude Code sends the whole context of the session to the model again. The part that it already sent before comes from a cache, and it counts as cache read. So cache read grows with the length of a session and with the number of its calls.

| Run | Version | Input | Cache creation | Cache read | Output |
|---|---|---|---|---|---|
| Run 1 | prose skill | 558 | 1,303,293 | 24,987,467 | 209,814 |
| Run 2 | prose skill | 568 | 1,517,789 | 26,477,343 | 212,788 |
| Average of runs 1 and 2 | prose skill | 563 | 1,410,541 | 25,732,405 | 211,301 |
| Run 3 | 0.3.1 | 614 | 1,559,552 | 33,430,585 | 231,759 |
| Run 4 | 0.3.1 | 614 | 1,568,313 | 31,834,097 | 221,751 |
| Average of runs 3 and 4 | 0.3.1 | 614 | 1,563,933 | 32,632,341 | 226,755 |
| Run 5 | 0.6.0 | 684 | 1,389,097 | 34,373,277 | 235,440 |
| Run 6 | 0.6.0 | 876 | 1,967,937 | 47,053,923 | 308,383 |
| Average of runs 5 and 6 | 0.6.0 | 780 | 1,678,517 | 40,713,600 | 271,912 |
| Gap from run 5 to run 6 | 0.6.0 | +192 | +578,840 | +12,680,646 | +72,943 |

On average, 0.6.0 uses more of each kind of token than both earlier versions. Compared with the prose skill, it reads 58 % more tokens from the cache. It also uses 39 % more input, 19 % more cache creation and 29 % more output. Compared with 0.3.1, it reads 25 % more tokens from the cache.

The two runs of 0.6.0 are far apart. Run 5 reads 34 % more cached tokens than the average of the prose skill. Run 6 reads 83 % more. So run 6 reads 37 % more cached tokens than run 5.

The special coordinator is measured on its own. Its tokens are never added to the runs, because in real use a coordinator serves a whole wave of tickets. A wave is a set of tickets that can start at the same time.

| Session | Input | Cache creation | Cache read | Output | Minutes |
|---|---|---|---|---|---|
| Special coordinator | 118 | 114,409 | 6,413,508 | 39,609 | 129 |

Its minutes go from its start to its last line. They include the time it waited for the runs and for the maintainer.

### Waiting time

| Run | Minutes from approval to ready for review |
|---|---|
| Run 1, prose skill | 14 |
| Run 2, prose skill | 17 |
| Average of runs 1 and 2 | 15.5 |
| Run 3, 0.3.1 | 19 |
| Run 4, 0.3.1 | 23 |
| Average of runs 3 and 4 | 21 |
| Run 5, 0.6.0 | 16 |
| Run 6, 0.6.0 | 29 |
| Average of runs 5 and 6 | 22.5 |
| Gap from run 5 to run 6 | +13 |

On average, a run of 0.6.0 takes 45 % longer than a run of the prose skill. It takes 7 % longer than a run of 0.3.1. Run 5 alone takes about as long as the prose skill. Run 6 takes almost twice as long.

### Where the tokens go

A private script split the tokens of each run in two ways, as #87 did for runs 3 and 4. The first split is by family, which is a group of agents with the same role, such as the implementers. The second split is by phase. A phase is one step of a run, such as the code map, where the run finds the code that the ticket touches.

- **The main session.** It explains about half of the extra cached tokens, compared with the prose skill. In runs 5 and 6, the main session reads clearly more than in any earlier run. The context of one call is everything the model reads at that call. The largest context of the main session is also the largest of the six runs.
- **The phases.** A phase counts the tokens of every agent that works during it. Compared with runs 3 and 4, the phases that grew the most are the question round, the code map and the retrospective. Runs 1 and 2 have no phase marks, so the split by phase compares only with runs 3 and 4.
- **The executor and the implementers.** They explain the other half. The executor is a sub-agent again in 0.6.0, but it still reads more than in the prose skill. In run 5, it reads about as much as the executor of 0.3.1, which was a full Orca session.
- **The gap between runs 5 and 6.** It comes mostly from the build phase. In run 6, three units were handed to the escalation implementer. That helper takes over a unit when the first implementer reports that it is stuck. Each of the three units got its own escalation implementer. The implementers of run 6 read about three times as many cached tokens as those of run 5.
- **The reviewers.** They read a little less than in the prose skill.

### The other private measures

The specification names four private measures. They stay in the private sandbox, and this record gives them in words only.

1. **Questions to the maintainer.** As in runs 1 to 4, each run asked the maintainer for answers in its question round, then for approval at the approval gate. After the build, each run also sent a notice that needed no answer. Each run also asked questions that the answer sheet did not cover. So the maintainer still had to answer during the runs. Run 6 asked more of these questions than run 5.
2. **Size of the plan file.** The plan of run 5 has about the size of the plans of runs 1 to 4. The plan of run 6 is the longest of the six runs, at the approval and at the end. In every run, the plan grows between the approval and the end.
3. **Tokens by agent and by phase.** The section above gives them in words.
4. **Largest context of each agent.** The main session reaches the largest context in every run. In runs 5 and 6, its largest context is larger than in any earlier run. The largest context of a helper is still the executor's, and it stays in the range of runs 1 to 4. In run 6, the escalation implementer of one unit reached a larger context than any implementer of the earlier runs.

### Quality

A fresh Claude Code session ranked the branches of the six runs without knowing which run made which (#217). It had the same brief as the review of runs 1 to 4. It found the code of every branch correct. It ranked the branches on how closely they follow the ticket and on how well their tests protect the behaviour.

The branch of run 6 ranks first, and the branch of run 5 ranks fifth. So 0.6.0 made the best branch and one of the two weakest, as 0.3.1 did in ADR-SIC-G. The two branches of the prose skill rank third and fourth. The two branches of 0.3.1 rank second and last. The reviewer put runs 1 to 4 in the same order as the review of ADR-SIC-G. So it judged the same way twice.

ADR-SIC-G names three causes of the weakest branch of 0.3.1. Two of them did not come back.

1. **The reviews of one run found nothing.** This came back in part. The code reviewers of run 5 found no problem of correctness. The blind reviewer then found gaps in its tests that no review of the run had flagged. These gaps are smaller than in the weakest branch of ADR-SIC-G. The code of run 5 is correct, and its test of the client check proves the right rule.
2. **A test passed before its code existed, and the run still went on.** This did not come back. A negative test checks that something forbidden is refused. Both runs proved each negative test of the ticket with `cstack unit break`. That command breaks the rule on purpose and checks that a test then fails.
3. **The plan held an unchecked claim and an unrequested change.** This did not come back. Each fact in both plans names its source line. Each change to what the ticket fixes names the question where the maintainer decided it.

### The success measures of the specification

1. The four kinds of tokens and the time of runs 5 and 6 are published next to runs 1 to 4, in this record. This measure is met.
2. A fresh reviewer ranked the six branches blind, and #217 published the result in words. This measure is met.
3. The four private measures are recorded for each run in the private sandbox. This measure is met.
4. The protocol of the measure lives in the private sandbox. It gained a dated section with the lessons of runs 5 and 6. The coordinator of the next step can repeat the measure from it alone. This measure is met.
5. This record holds the results and the decision of the maintainer. This measure is met.

## Decision

The maintainer decided on 2026-12-13 to look into the cost first. Before any new step of the roadmap, a study splits the gap between 0.3.1 and 0.6.0 agent by agent and phase by phase. #87 did the same for the gap between the prose skill and 0.3.1. The maintainer's reason is that the next step must target the right cost.

The results show why the target matters. Step 2 of the roadmap proves the ticket at the push and removes the checks of each unit. So it mainly cuts the work of the build and of the executor. But about half of the extra cost of 0.6.0 sits in the main session, and step 2 removes only a part of its work.

## Limits of the comparison

- Each version ran only twice, on one ticket. The gap between runs 5 and 6 is larger than the gap between the averages of 0.3.1 and 0.6.0. Run 6 read 37 % more cached tokens than run 5 and took 13 more minutes. Their branches rank first and fifth. A later step shows its effect only when that effect is larger than this spread.
- Claude Code and Orca are newer than in runs 1 to 4. Runs 5 and 6 used Claude Code 2.1.346 and Orca 1.4.308. Runs 1 and 2 used Claude Code 2.1.327, and runs 3 and 4 used 2.1.329. The model and the effort level of the main session stayed the same.
- Runs 5 and 6 ran in auto permission mode, and runs 1 to 4 ran in bypass mode. In auto mode, Claude Code checks each action before it runs it. In bypass mode, it runs every action without a check.
- A special coordinator answered runs 5 and 6, while the maintainer answered runs 1 to 4 in their own chat. The answers were the same where the answer sheet covered the question. The questions that the sheet did not cover differ between runs 5 and 6, because each run writes its own questions.
- The starting commit declares a project MCP server, which is a tool server that Claude Code can connect to. In auto mode, Claude Code asks about this server before each session starts. That dialog blocks the worker until someone answers it. The maintainer chose to continue without the server in both runs. Claude Code still loaded its list of tools, as in runs 1 to 4, and no run ever called it.
- The first start of run 6 failed after ten minutes, because nobody answered that dialog in time. That start never got its task and wrote no session file, so it is not counted.
- The settings of runs 5 and 6 add a test report per test case. `cstack unit break` needs that report to prove a negative test. Runs 3 and 4 had no such report.
- The Python environments of runs 1 to 4 were deleted. The environments of runs 5 and 6 were rebuilt with only the package versions published before the runs of ADR-SIC-G.
- The time of the prose runs starts at the first commit of the plan, which comes a little after the approval. ADR-SIC-G explains this.
- The reviewer was a Claude Code session, not a person. It ran in auto mode, while the reviewer of ADR-SIC-G ran in bypass mode.

## Consequences

- A study of the gap between 0.3.1 and 0.6.0 comes next, before step 2. It reads the session files of runs 3 to 6, which the private sandbox already holds. So it needs no new run. Its result tells the maintainer which cost the next step must cut. The maintainer then decides whether step 2 stays the next step.
- Runs 5 and 6 stay the baseline of the roadmap. Every later step compares its two runs with them, to show what the step brought. It also compares with runs 1 and 2, to show the total gain.
- The private protocol of the measure gained a section of lessons from runs 5 and 6. The most important lesson is that the maintainer must stay at the screen when each run starts, to answer the dialog about the MCP server.
- In run 6, the hook of `cstack` refused two commands of the escalation implementers. Both commands named the folder of the run records. This point goes to the next digest of the retrospectives.
