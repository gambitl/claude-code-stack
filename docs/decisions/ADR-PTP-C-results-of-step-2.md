# ADR-PTP-C: Results of step 2

Status: accepted, 2026-12-15.
Ticket: https://github.com/gambitl/claude-code-stack/issues/230

## Context

The project "Prove the ticket at the push" is step 2 of the roadmap of `cstack`. Its specification is [`docs/projects/prove-the-ticket-at-the-push.md`](../projects/prove-the-ticket-at-the-push.md), and its epic is #221. The project changed three things, and `cstack` 0.7.0 holds all three.

1. The proof of a ticket moved from each unit to the push. `cstack publish` now runs two checks before it pushes. The old tests run on the new code, and the new tests run on the old code. ADR-PTP-A explains these checks.
2. The checks of each unit went away. An implementer writes its code and its tests in the order it wants, and it commits them itself. ADR-PTP-B records the plan format that goes with this change.
3. Three sentences in the prompts now ask the agents to read in batches. An agent reads in batches when it asks for several independent reads in one answer, instead of one read per answer.

Runs 7 and 8 measured 0.7.0 (#229). They worked on the same comparison ticket as runs 1 to 6, from the same starting commit. The comparison ticket is a private copy of a real work ticket. They ran on 2026-12-15, one after the other, in the same setup as runs 5 and 6. A special coordinator started each run as an Orca worker, and it answered the questions of each run from the answer sheet of the maintainer. ADR-MFR-A describes this setup and the agents of a run.

One thing differs from runs 1 to 6. Runs 1 to 6 stopped after their retrospective, because the sandbox has no forge. A forge is the service that hosts the repository and its pull requests, such as GitHub. Runs 7 and 8 went one step further. After the retrospective, each run ran `cstack publish --checks-only`. This option runs the two checks at the push, then stops before it looks for the forge. So runs 7 and 8 did a little more work than runs 1 to 6.

`cstack measure` measured runs 7 and 8 from a copy of their session files, as for runs 1 to 6. This record gives the token and time results as figures, as the specification allows. It gives every other measure in words only.

## Results

### Tokens

ADR-MFR-A explains the four kinds of tokens. Cache read grows with the length of a session and with the number of its calls.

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
| Run 7 | 0.7.0 | 746 | 1,861,826 | 43,395,353 | 321,158 |
| Run 8 | 0.7.0 | 620 | 1,534,560 | 31,906,778 | 239,147 |
| Average of runs 7 and 8 | 0.7.0 | 683 | 1,698,193 | 37,651,066 | 280,153 |
| Gap from run 7 to run 8 | 0.7.0 | −126 | −327,266 | −11,488,575 | −82,011 |

On average, 0.7.0 reads 7.5 % fewer tokens from the cache than 0.6.0. It uses 12 % less input, about the same cache creation and 3 % more output. Runs 7 and 8 also paid for the checks at the push, which runs 5 and 6 never ran. Without the phase after the retrospective, runs 7 and 8 read 13 % fewer cached tokens than runs 5 and 6.

0.7.0 still costs more than both earlier versions. Compared with the prose skill, it reads 46 % more tokens from the cache and writes 33 % more output. Compared with 0.3.1, it reads 15 % more tokens from the cache.

The two runs of 0.7.0 are far apart again. Run 7 read 36 % more cached tokens than run 8. Run 8 alone reads about as much as 0.3.1.

The special coordinator is measured on its own, as in step 1. Its tokens are never added to the runs.

| Session | Input | Cache creation | Cache read | Output | Minutes |
|---|---|---|---|---|---|
| Special coordinator of runs 5 and 6 | 118 | 114,409 | 6,413,508 | 39,609 | 129 |
| Special coordinator of runs 7 and 8 | 130 | 116,259 | 7,360,643 | 44,145 | 124 |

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
| Run 7, 0.7.0 | 29 |
| Run 8, 0.7.0 | 20 |
| Average of runs 7 and 8 | 24.5 |
| Gap from run 7 to run 8 | −9 |

On average, a run of 0.7.0 takes two minutes longer than a run of 0.6.0, which is 9 % longer. It takes 58 % longer than a run of the prose skill. Run 8 alone takes about as long as a run of 0.3.1.

These minutes end at the line "Ready for review at" of the plan. So they leave out the checks at the push, which come after the retrospective. One call of `cstack publish --checks-only` took about 7 seconds in run 7 and about 10 seconds in run 8. The whole `publish` phase took less than a minute in each run.

### Why run 7 cost more than run 8

Three events explain most of the gap between the two runs.

1. Run 7 started two planning helpers of type `code-architect`, and run 8 started none.
2. The plan phase of run 7 read more than three times as many cached tokens as in run 8.
3. Near the end of run 7, after the build, the executor was stopped by mistake from the terminal of the run. The run went on with a fresh executor, which picked up from the plan file, as the skill allows. The maintainer decided to keep run 7 in the comparison, with this cost named. The restart cost a little, but much less than the gap.

### Where the tokens go

A private script split the tokens of each run by family of agents and by phase, as in ADR-MFR-A.

- **The implementers and the executor.** They cost clearly less than in runs 5 and 6. This is the work that the checks of each unit made heavier. Part of the gap comes from run 6, where three units went to the escalation implementer. Against run 5 alone, the implementers still read less.
- **The build phase.** It cost less than in runs 5 and 6.
- **The reviewers and the CTO advisor.** They cost more than in runs 5 and 6, and the review phase cost more too.
- **The main session.** It cost about the same as in runs 5 and 6. ADR-MFR-A found that it explains about half of the extra cost of 0.6.0 compared with the prose skill. Step 2 did not change that part.

### The four measures that step 2 added

US-5 of the specification added four measures. They stay in the private sandbox, and this record gives them in words only.

1. **Output tokens by family and by phase.** The implementers and the executor wrote fewer output tokens than in runs 5 and 6. The reviewers and the CTO advisor wrote more. The main session wrote a little less.
2. **Grouped tool calls.** A call is grouped when one answer of the model asks for several tool calls at once. Over all agents, the share of grouped calls stayed about the same as in runs 5 and 6. The main session grouped more in run 7, but not in run 8. The reviewers and the implementers grouped less. So the three sentences about reads in batches did not change the share in a clear way.
3. **Questions about tests.** Runs 7 and 8 asked about as many questions about tests as runs 5 and 6. All of them came in the question round, before the plan. No run asked about tests at the approval gate or during the build. But no run of steps 1 and 2 changed an old test. So none of them could ask the old question about a changed test at the approval gate, and these runs do not show the effect of removing it.
4. **Escalations.** No unit of run 7 or run 8 went to the escalation implementer. Apart from that, Orca sent the runs four automatic notices, once in run 7 and three times in run 8. Orca sends this notice when the coordinator ends its turn while a question of the worker is open. It tells the worker to decide the question itself. Each time, the run decided nothing itself. It asked the coordinator again and waited for the real answer.

### The other private measures

1. **Questions to the maintainer.** As in runs 1 to 6, each run asked for answers in its question round, then for approval at the approval gate. Each run also asked one question that the answer sheet did not cover. So the maintainer still had to answer during the runs.
2. **Size of the plan file.** Both plans are shorter than the plans of runs 5 and 6, at the end of the run. In both runs, the plan grows between the approval and the end, as in every earlier run.
3. **Largest context of each agent.** The main session reaches the largest context in both runs, as in every earlier run. In run 8, it is close to the range of runs 1 to 4. In run 7, it is about as large as in runs 5 and 6.

### The checks at the push

Both runs passed both checks at the first try.

The check of the new tests proved the new tests of both runs through an error, not through an assertion. Each new test file imports a new module that the old code does not have. So on the old code, each file fails as a whole, and no single case is checked on its own. ADR-PTP-A accepts this kind of failure, and the summary lists it apart.

### Quality

A fresh Claude Code session ranked the branches of the eight runs without knowing which run made which. It had the brief of #217, with only the count and the names of the candidates changed. The candidates of runs 1 to 6 were built again with the method of #217, and they gave the same commits as in #217.

The reviewer found the code of every branch correct. It wrote one shared set of tests that compares each branch with the reference script, and every branch passed it. Then it planted bugs in each branch on purpose, one at a time, and ran the branch's own tests on each bug. Tests are better when they fail on more of these bugs. The ranking rests first on this measure, then on how easy the code is to read and on how closely it follows the ticket. The gaps between the branches are small.

The branch of run 7 ranks first, and the branch of run 8 ranks seventh. So 0.7.0 made the best branch and one of the two weakest. In the earlier reviews, 0.3.1 and 0.6.0 also made one strong branch and one weak branch each. The two branches of 0.6.0 rank second and fifth. The two branches of the prose skill rank third and sixth. The two branches of 0.3.1 rank fourth and last.

- **Run 7.** Its tests are the only ones that caught every planted bug.
- **Run 8.** Its tests missed bugs in two sort orders and in one threshold, because its sort tests use data where both orders agree. Its code also adds a helper to a shared module that the ticket did not list, and it holds comments about the run itself. Its approved plan named the helper.

The reviewer did not keep the order of runs 1 to 4 that #33 and #217 gave. Runs 1 and 3 swapped places, and runs 2 and 4 kept theirs. This reviewer planted more bugs than the reviewer of #217, and the branches are close. So a small change of method can swap two neighbours. Runs 5 and 6 kept their order of #217.

ADR-SIC-G names three causes of the weakest branch of 0.3.1. ADR-MFR-A checked them for runs 5 and 6. For runs 7 and 8, two of them did not come back.

1. **The reviews of one run found nothing.** This came back in part, in run 8. Its reviewers found and fixed two tests of the client check that passed for the wrong reason. But no review of the run flagged its weak sort tests. The reviews of run 7 found no problem, and the blind reviewer found none either.
2. **A test passed before its code existed, and the run still went on.** This did not come back. Step 2 removed the command that proved each negative test, and the reviewers took its place. In run 7, the reviewers broke a copy of the code for each negative criterion, and a test failed each time. In run 8, they did the same for the two client checks. The tests of every branch caught the bugs that the blind reviewer planted in the client checks.
3. **The plan held an unchecked claim and an unrequested change.** This did not come back. The new helper of run 8 is written in its approved plan.

### The success measures of the specification

1. In runs 7 and 8, the maintainer got no question about tests at the approval gate or during the build. This measure is met. No run changed an old test, so the old question about a changed test could not come up anyway.
2. In runs 7 and 8, no unit went to the escalation implementer. This measure is met.
3. The four kinds of tokens and the time of runs 7 and 8 are published next to runs 1 to 6, in #229 and in this record. This measure is met.
4. A fresh reviewer ranked the branches of runs 1 to 8 blind. This record and the comment on #230 publish the result in words. This measure is met.
5. This record holds the results and the decision of the maintainer. This measure is met.

## Decision

The maintainer decided on 2026-12-15 to keep step 2. Version 0.7.0 stays, and the checks of each unit do not come back. The maintainer's reason is that the work on the rest of the roadmap has already started, in other sessions.

The results support this choice. The quality did not drop. 0.7.0 made the best of the eight branches. Its weaker branch ranks seventh, just behind the weaker branches of 0.6.0 and of the prose skill. The cost went down a little, and the time went up by two minutes. These gaps are smaller than the spread between the two runs of one version, so they are not a strong signal in either direction.

## Limits of the comparison

- Each version ran only twice, on one ticket. The two runs of 0.7.0 are far apart, as were the two runs of 0.6.0. Run 7 read 36 % more cached tokens than run 8 and took nine more minutes. The gap between the averages of 0.6.0 and 0.7.0 is smaller than the spread inside each version. So these runs cannot show a small effect of step 2.
- Step 2 made two changes at once. It removed the checks of each unit, and it added the three sentences about reads in batches. The maintainer chose this on 2026-12-13, against the advice of the agent. The share of grouped calls did not move in a clear way. So the gain most likely comes from the removal of the checks of each unit, but the measure cannot prove it.
- Runs 1 to 6 never ran the checks at the push, and runs 7 and 8 did. So runs 7 and 8 did a little more work. The time of a run leaves those checks out, but the tokens include them.
- The executor of run 7 was stopped by mistake, and a fresh executor finished the run. The maintainer kept the run. Its tokens include the cost of the restart.
- Claude Code and Orca are newer than in all earlier runs. Runs 7 and 8 used Claude Code 2.1.347 and Orca 1.4.310. The model and the effort level of the main session stayed the same as in runs 1 to 6.
- Runs 5 to 8 ran in auto permission mode, and runs 1 to 4 ran in bypass mode. ADR-MFR-A explains the difference.
- In runs 7 and 8, Orca told the runs four times to decide an open question themselves. The runs never did. Had a run done it, the two runs would have got different answers.
- The spec of each run carried the step to the checks at the push. The conventions file of the sandbox did not change, unlike what AC4 of US-5 said. This kept the starting commit the same for every candidate of the blind review.
- The reviewer was a Claude Code session, not a person. A ranking of eight branches is less stable than a ranking of six, because more pairs are close.
- The reviewer of this step used a stronger method than the reviewer of #217, with more planted bugs. Runs 1 and 3 swapped places compared with #33 and #217. So the order of two close branches can change from one review to the next.

## Consequences

- Step 3 of the roadmap goes on, as epic #245. Its first milestone had already started, and its second milestone waited for this decision. That second milestone can start now.
- Runs 5 and 6 stay the baseline of the roadmap. Runs 7 and 8 join the comparison. The runs of step 3 compare with runs 1 to 8, and their blind review ranks ten branches.
- The main session is still the largest cost of a run, and step 2 did not change it. Step 3 targets it, because one short page replaces the plan file and one builder agent runs the build.
- The reviewers are now the only safety net for the negative tests. They did that job in both runs. In run 8, they still missed weak sort tests. Ticket #258 of step 3 makes the independent review cover every angle.
- Run 8 left comments about the run itself in its code. This point goes to the next digest of the retrospectives.
- The private protocol of the measure gained the lessons of step 2. After each run, the coordinator checks that no run answered its own question after the automatic notice of Orca.
