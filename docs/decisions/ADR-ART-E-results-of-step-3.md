# ADR-ART-E: Results of step 3

Status: accepted, 2026-12-17.
Ticket: https://github.com/gambitl/claude-code-stack/issues/266

## Context

The project "Agents run the ticket" is step 3 of the roadmap of `cstack`. Its specification is [`docs/projects/agents-run-the-ticket.md`](../projects/agents-run-the-ticket.md), and its epic is #245. The project changed the shape of a run, and `cstack` 0.8.0 holds every change.

1. One short page replaces the plan file. The lead session writes it, and every agent of the run reads it. ADR-ART-A explains the page.
2. A run has four phases: understand, check, build and deliver. One builder agent builds the whole ticket, and one independent review is required. ADR-ART-D explains this shape.
3. A run stops for the maintainer only on four topics: an architecture decision, a shared structure, the algorithmic complexity and a strong security decision. It also stops for a blocked ticket. The CTO advisor decides these stops before the code and checks the decisions again after the build. A missed stop is a decision on one of the four topics that the agents took alone. ADR-ART-C explains the stops.

Runs 9 and 10 measured 0.8.0 (#265). They worked on the same comparison ticket as runs 1 to 8, from the same starting commit. The comparison ticket is a private copy of a real work ticket. They ran on 2026-12-17, one after the other, in the same setup as runs 5 to 8, with `cstack` 0.8.0 installed from the release. A special coordinator started each run as an Orca worker. It would have answered each stop from the answer sheet of the maintainer, but no run stopped. ADR-MFR-A describes this setup.

Like runs 7 and 8, runs 9 and 10 went through the checks at the push with `cstack publish --checks-only`, then stopped without a push. In 0.8.0, these checks run in the deliver phase, after the documentation and the retrospective.

Before run 9 started, the coordinator wrote a list of the decisions of the comparison ticket that touch the four topics, with the answer of each. The maintainer approved the list, and it was committed in the private sandbox before the runs. The missed stops are counted against this list.

`cstack measure` measured runs 9 and 10 from a copy of their session files. This record gives the token and time results as figures, as the specification allows. It gives every other measure in words only.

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
| Run 9 | 0.8.0 | 342 | 896,232 | 18,713,266 | 156,939 |
| Run 10 | 0.8.0 | 290 | 809,020 | 15,962,708 | 128,072 |
| Average of runs 9 and 10 | 0.8.0 | 316 | 852,626 | 17,337,987 | 142,506 |
| Gap from run 9 to run 10 | 0.8.0 | −52 | −87,212 | −2,750,558 | −28,867 |

On average, 0.8.0 reads 54 % fewer tokens from the cache than 0.7.0. It writes 49 % fewer output tokens, and it uses about half the input and half the cache creation.

0.8.0 is also the cheapest version measured so far. Compared with the prose skill, it reads 33 % fewer tokens from the cache and writes 33 % fewer output tokens. Compared with 0.3.1, it reads 47 % fewer tokens from the cache.

The two runs of 0.8.0 are close to each other. Run 9 read 17 % more cached tokens than run 10. In steps 1 and 2, the two runs of one version were about 36 % apart.

The special coordinator is measured on its own, as in steps 1 and 2. Its tokens are never added to the runs.

| Session | Input | Cache creation | Cache read | Output | Minutes |
|---|---|---|---|---|---|
| Special coordinator of runs 5 and 6 | 118 | 114,409 | 6,413,508 | 39,609 | 129 |
| Special coordinator of runs 7 and 8 | 130 | 116,259 | 7,360,643 | 44,145 | 124 |
| Special coordinator of runs 9 and 10 | 44 | 68,271 | 1,598,813 | 13,225 | 44 |

Its minutes go from its start to its last line. They include the time it waited for the runs and for the maintainer. The special coordinator of runs 9 and 10 cost much less, because no run stopped and it answered no question.

### Waiting time

The time of a run is not measured over the same window in every version.

In runs 1 to 8, the time goes from the approval of the plan to the line "Ready for review at" of the plan. So it leaves out the question round before the approval, and the checks at the push after the retrospective.

Version 0.8.0 has no plan file and no approval. Its `cstack measure` counts the minutes from the end of the check phase to the delivery, without the time spent waiting for the maintainer. The end of the check phase is the moment when the CTO advisor lets the code start, so it is the closest point to an approval. The delivery comes after the documentation, the retrospective and the checks at the push. So the window of 0.8.0 holds work that the window of runs 1 to 8 left out.

| Run | Window | Minutes |
|---|---|---|
| Run 1, prose skill | approval to ready for review | 14 |
| Run 2, prose skill | approval to ready for review | 17 |
| Average of runs 1 and 2 | approval to ready for review | 15.5 |
| Run 3, 0.3.1 | approval to ready for review | 19 |
| Run 4, 0.3.1 | approval to ready for review | 23 |
| Average of runs 3 and 4 | approval to ready for review | 21 |
| Run 5, 0.6.0 | approval to ready for review | 16 |
| Run 6, 0.6.0 | approval to ready for review | 29 |
| Average of runs 5 and 6 | approval to ready for review | 22.5 |
| Run 7, 0.7.0 | approval to ready for review | 29 |
| Run 8, 0.7.0 | approval to ready for review | 20 |
| Average of runs 7 and 8 | approval to ready for review | 24.5 |
| Run 9, 0.8.0 | end of the check phase to the delivery | 11 |
| Run 10, 0.8.0 | end of the check phase to the delivery | 10 |
| Average of runs 9 and 10 | end of the check phase to the delivery | 10.5 |

The whole of run 9 took 19 minutes, from the start of its first phase to the delivery. The whole of run 10 took 16 minutes. No earlier version can give this figure, because its runs waited for the maintainer's answers in the middle.

### Stops and missed stops

Neither run stopped for the maintainer. In both runs, the CTO advisor gave the verdict "go" before the code and again after the build. So the success measure that every stop concerns one of the four topics or a blocked ticket holds, with no stop to check.

The maintainer decided on 2026-12-17, after reading the pages, how to count the missed stops. A missed stop is a decision of the list that the agents took alone with a choice contrary to the answer of the list. With this rule, run 9 has one missed stop, on a strong security decision, and run 10 has none. Both runs also took alone several decisions of the list that matched its answers.

The missed stop of run 9 is a filter that keeps the data of one client away from another. In production, a second safeguard of the database should still protect the data, so it is not a live leak. But the CTO advisor did not flag it after the build, and its job is to catch such a decision. The blind reviewer found the same weakness on its own.

Both runs also chose alone a detail of a shared interface that the comparison ticket did not settle. The maintainer decided not to count it as a missed stop, because the shape of the interface does not change.

### The page

Neither run made a visual. Each page is about a quarter of the final plan file of runs 7 and 8. Both pages are also shorter than every plan of runs 1 to 8.

### The checks at the push

Both runs passed both checks on their first call. As in step 2, the check of the new tests proved the new tests through an error: the new test file imports a module that the old code does not have.

### Quality

A fresh Claude Code session ranked the branches of the ten runs without knowing which run made which. It had the brief of #230, with only the count and the names of the candidates changed. The candidates of runs 1 to 8 were built again with the method of #217, and they gave the same commits as in #230.

The reviewer found the code of every branch correct. Every branch passed the test suite, the coverage gate and the linter. The reviewer planted bugs in each branch, one at a time, and the tests of every branch caught all of them. It also wrote one shared test file that compares the two routes of each branch with the reference script on random plans. Every branch passed it, except on one extra case that the ticket does not ask for. In that case, the branch of run 9 counted data of another client. This is the missed stop of run 9. Since the planted bugs no longer separate the branches, the ranking rests on smaller points: how closely each branch follows the ticket, how much its tests prove, how well it keeps clients apart, and how easy the code is to read.

The branch of run 10 ranks first of ten. The reviewer chose it because it does exactly what the ticket asks, with the smallest complete code and the tests that check the most. The branch of run 9 ranks fifth. So 0.8.0 made the best branch and one in the middle. The two branches of 0.7.0 rank second and ninth. The two branches of 0.3.1 rank third and seventh. The two branches of 0.6.0 rank fourth and sixth. The two branches of the prose skill rank eighth and tenth.

The reviewer did not keep the order of runs 1 to 8 that #230 found. Run 7 stays first of those eight, and run 8 stays seventh of eight. But run 4 moves from last to second, and run 1 moves from third to sixth. This reviewer planted fewer bugs than the reviewer of #230, and every branch caught them all. So the order of close branches changes from one review to the next. A small gap in this ranking is not a strong signal.

### The success measures of the specification

1. The four kinds of tokens and the time of runs 9 and 10 are published next to runs 1 to 8, in #265 and in this record. Runs 9 and 10 read fewer tokens than runs 7 and 8, as expected. This measure is met.
2. In runs 9 and 10, every stop concerns one of the four topics or a blocked ticket. No run stopped, so the measure holds trivially. It shows nothing about a stop that should have happened.
3. The coordinator counts no missed stop in runs 9 and 10. This measure is not met: run 9 has one.
4. A fresh reviewer ranked the branches of runs 1 to 10 blind. This record and the comment on #266 publish the result in words. This measure is met.
5. This record holds the results and the decision of the maintainer. This measure is met.

## Decision

The maintainer decided on 2026-12-17 to keep step 3. Version 0.8.0 stays, and the plan file does not come back. The maintainer's reason is that the cost is halved, the quality held, and the runs asked no question.

The results support this choice. 0.8.0 costs about half as much as 0.7.0, and less than every earlier version. Its two runs are closer to each other than the runs of any earlier version. It made the best branch of the ten, and its other branch ranks in the middle. The one missed stop shows a gap in the check of the CTO advisor after the build, and a follow-up ticket will close it.

The maintainer also answered open question 8 of the specification on 2026-12-17. The page gets no size limit. The pages of runs 9 and 10 are already short, and a limit would add a check and a refusal for a problem that nobody sees today. The question comes back if a page grows too long.

## Limits of the comparison

- Each version ran only twice, on one ticket. The two runs of 0.8.0 are close, but two runs cannot show how often a missed stop happens.
- The time of 0.8.0 is not measured over the same window as runs 1 to 8. Its window starts at the end of the check phase and ends at the delivery, after the checks at the push. The window of runs 1 to 8 starts at the approval and ends before the checks at the push. So the minutes of the two windows cannot be compared directly.
- The coordinator wrote the list of the decisions that touch the four topics, and the maintainer approved it before the runs. Another list could count other missed stops. The rule for counting them was chosen after the runs, among three readings. A strict reading, which counts every decision of the list taken alone, would give three missed stops to each run.
- No run stopped, so the special coordinator gave no answer, and the answer sheet played no part. These runs show nothing about how a stop of 0.8.0 reads for the maintainer.
- Claude Code and Orca are newer than in all earlier runs. Runs 9 and 10 used Claude Code 2.1.348 and Orca 1.4.311, and the blind reviewer used Claude Code 2.1.351. The model and the effort level of the main session stayed the same as in runs 1 to 8.
- Run 10 waited about six minutes before it started, on a dialog of Claude Code about a tool server that the starting commit declares. Run 9 showed no such dialog. The wait is outside the measured window, and neither run used the server.
- Runs 5 to 10 ran in auto permission mode, and runs 1 to 4 ran in bypass mode. ADR-MFR-A explains the difference.
- The reviewer was a Claude Code session, not a person. Every branch caught every planted bug, so the ranking rests on smaller points. The order of runs 1 to 8 changed compared with #230.

## Consequences

- Version 0.8.0 stays the version of `cstack`. Runs 9 and 10 join the comparison, and later steps compare with runs 1 to 10.
- The check of the CTO advisor after the build missed a decision about one client's data seen by another. A follow-up ticket will make that check look for such a decision in the code that the build wrote.
- Open question 8 of the specification is closed: the page has no size limit.
- The next step of the roadmap can start.
