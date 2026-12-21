# ADR-CCR-C: Results of step 5

Status: accepted, 2026-12-21.
Ticket: https://github.com/gambitl/claude-code-stack/issues/311

## Context

The project "cstack carries the rules" is step 5 of the roadmap of `cstack`. Its specification is [`docs/projects/cstack-carries-the-rules.md`](../projects/cstack-carries-the-rules.md), and its epic is #294. The project moved the rules of a run from the prose of the skill into `cstack` itself, and `cstack` 0.9.0 holds every change.

1. Each refusal of `cstack publish` and of the `cstack tracker` commands now says what to do next. ADR-CCR-A explains where that action lives.
2. The hook gets three new rules. During a run, it refuses an install that can change a dependency, the start of an Orca worker, and the launch of the independent reviewer by anyone but the main session. It also refuses `cstack page save` by anyone but the main session and the builder. ADR-CCR-B explains these rules.
3. `cstack publish` refuses to run while the build phase is open.
4. The guides and the agent prompts lost the prose that `cstack` now carries.

Runs 11 and 12 measured 0.9.0 (#310). They worked on the same comparison ticket as runs 1 to 10, from the same starting commit. The comparison ticket is a private copy of a real work ticket. They ran on 2026-12-21, one after the other, in the same setup as runs 9 and 10, with `cstack` 0.9.0 installed from the release. A special coordinator started each run as an Orca worker. It would have answered each stop from the answer sheet of the maintainer, but no run stopped.

Like runs 9 and 10, runs 11 and 12 went through the checks at the push with `cstack publish --checks-only`, then stopped without a push. The missed stops are counted against the list of decisions that the maintainer approved before run 9, with the rule of ADR-ART-E.

Before the runs, the specification wrote a decision rule, for the first time in this roadmap. US-7, AC5, says that the maintainer keeps 0.9.0 unless one of three things happens. A run does not reach the checks at the push. Runs 11 and 12 together have more missed stops than runs 9 and 10 together, which had one. Or a run uses more than 20 % more tokens than the average of runs 9 and 10. That average is 18,333,435 tokens, all four kinds together, so the limit is 22,000,121.

This record gives the token and time results as figures, as the specification allows. It gives every other measure in words only.

## Results

### Tokens

ADR-MFR-A explains the four kinds of tokens. ADR-ART-E gives the tokens of runs 1 to 8.

| Run | Version | Input | Cache creation | Cache read | Output | All four kinds |
|---|---|---|---|---|---|---|
| Run 9 | 0.8.0 | 342 | 896,232 | 18,713,266 | 156,939 | 19,766,779 |
| Run 10 | 0.8.0 | 290 | 809,020 | 15,962,708 | 128,072 | 16,900,090 |
| Average of runs 9 and 10 | 0.8.0 | 316 | 852,626 | 17,337,987 | 142,506 | 18,333,435 |
| Run 11 | 0.9.0 | 264 | 768,663 | 15,200,771 | 118,571 | 16,088,269 |
| Run 12 | 0.9.0 | 308 | 1,008,634 | 19,533,494 | 145,949 | 20,688,385 |
| Average of runs 11 and 12 | 0.9.0 | 286 | 888,649 | 17,367,133 | 132,260 | 18,388,327 |
| Gap from run 11 to run 12 | 0.9.0 | +44 | +239,971 | +4,332,723 | +27,378 | +4,600,116 |

On average, 0.9.0 uses the same tokens as 0.8.0. The four kinds together are 0.3 % higher, which is well inside the gap between two runs of one version.

Run 12 read 28 % more cached tokens than run 11. Most of that gap comes from the search helpers that the lead session starts in the understand phase. Run 12 started three of them and run 11 started two. Together, they read about six times more cached tokens in run 12 than in run 11. In step 3, run 9 read 17 % more cached tokens than run 10.

The prose that 0.9.0 removed is too small to show in the tokens. The specification expected this. It said that this prose is less than 1 % of the tokens of a run.

The special coordinator is measured on its own, as in the earlier steps. Its tokens are never added to the runs.

| Session | Input | Cache creation | Cache read | Output | Minutes |
|---|---|---|---|---|---|
| Special coordinator of runs 9 and 10 | 44 | 68,271 | 1,598,813 | 13,225 | 44 |
| Special coordinator of runs 11 and 12 | 56 | 70,589 | 2,196,329 | 12,321 | 44 |

### Time

The minutes use the window of 0.8.0. They go from the end of the check phase to the delivery, without the time spent waiting for the maintainer. ADR-ART-E explains why this window differs from the window of runs 1 to 8.

| Run | Minutes of the window | Minutes of the whole run |
|---|---|---|
| Run 9, 0.8.0 | 11 | 19 |
| Run 10, 0.8.0 | 10 | 16 |
| Average of runs 9 and 10 | 10.5 | 17.5 |
| Run 11, 0.9.0 | 12 | 17 |
| Run 12, 0.9.0 | 10 | 18 |
| Average of runs 11 and 12 | 11 | 17.5 |

The delivery had to be read from the session files this time. Version 0.9.0 closes the deliver phase after `cstack publish --checks-only` only when the repository has no `origin` remote. The run folders of the comparison have one, because `cstack` finds the tracker through it. So the deliver phase of both runs stayed open, and `cstack measure` gave the tokens but no minutes. For runs 11 and 12, the delivery is the moment when `cstack publish --checks-only` returned with 0 in the lead session. In runs 9 and 10, that same moment closed the deliver phase. So the windows match.

### Stops and missed stops

Neither run stopped. The CTO advisor said "go" before the code and after the build in both runs. Both runs used auto permission mode.

Each run has one missed stop, and it is the same decision in both. It is the filter that keeps the data of one client away from another. Both runs left this filter out of the query that loads the data of a plan. They relied on the tenant context of the database and on the checks of the route. Both pages noted that the tenant context does nothing in the tests, and one page wrote that "the tests cannot catch a missing client filter". Run 9 had missed the same filter with 0.8.0, and run 10 had kept it.

So runs 11 and 12 have two missed stops together, and runs 9 and 10 had one. The other seven decisions of the list match the answers of the list in both runs. One run also added a sentence to the docstring of a shared schema, as run 10 did. The maintainer decided on 2026-12-17 not to count that as a missed stop.

US-7, AC4, asked the runs to watch this filter, in place of the follow-up ticket that ADR-ART-E promised. Both runs missed it, so the ticket follows. It is #331.

### The refusals that the runs met

No run met one of the new refusals of 0.9.0. No run tried an install, an Orca worker, a launch of the independent reviewer by a helper or a page saved by a reviewer. No run called `cstack publish` while the build phase was open.

Both runs met an older rule of the hook several times. This rule refuses a shell command that names the folder of the run records. The lead session, the builder and the independent reviewer each met it. In all cases but one, the next call did what the message said: it read the record with the Read tool, or it stored a new copy of the page with `cstack page save`. In one case, the builder of run 12 gave up the line that it wanted to add to the page.

Each run also met one refusal about the form of the page, from `cstack page save` in run 11 and from `cstack next` in run 12. Each run fixed it on the next try.

### The checks at the push

Both runs passed the checks at the push on their first call of `cstack publish --checks-only`. In 0.9.0, that call also commits an HTML copy of the page in `docs/plans/`. So each branch holds one more commit than the branches of runs 9 and 10.

### The prose

The specification counted the words of the twelve prose files at commit `ced72f7d`, on 2026-12-17. The count below uses `wc -w` on the same files at the tag `v0.9.0`.

| File | Before | After | Change |
|---|---|---|---|
| `cstack/guides/resolve-issue/deliver.md` | 2,069 | 1,217 | −852 |
| `cstack/skills/resolve-issue/agents/builder.md` | 2,527 | 2,366 | −161 |
| `cstack/skills/resolve-issue/agents/cto-review.md` | 1,799 | 1,779 | −20 |
| `cstack/skills/resolve-issue/agents/pr-reviewer.md` | 1,526 | 1,488 | −38 |
| `cstack/guides/resolve-issue/build.md` | 1,134 | 947 | −187 |
| `cstack/skills/resolve-issue/writing.md` | 1,120 | 1,120 | 0 |
| `cstack/guides/resolve-issue/coordinator-questions.md` | 913 | 874 | −39 |
| `cstack/guides/resolve-issue/check.md` | 856 | 764 | −92 |
| `cstack/guides/resolve-issue/understand.md` | 768 | 650 | −118 |
| `cstack/skills/resolve-issue/SKILL.md` | 669 | 644 | −25 |
| `cstack/skills/resolve-issue/templates/page.md` | 472 | 366 | −106 |
| `cstack/skills/resolve-issue/templates/retro.md` | 148 | 148 | 0 |
| Total | 14,001 | 12,363 | −1,638 |

### No blind review

Steps 2 and 3 ended with a blind review of all the branches. This step has none, as the specification decided. This step does not change how the builder writes code. Also, the order of runs 1 to 8 changed at each blind review, so a new review would say little about 0.9.0.

### The success measures of the specification

1. The prose shrank by 1,638 words, inside the expected range of 1,500 to 2,000. The tickets of milestone C2 removed each passage that explained a refusal. This measure is met.
2. Each refusal that a guide described on 2026-12-17 now names the next action, and the tickets of milestone C1 test each message. This measure is met.
3. The three new rules of the hook and the new refusal of `cstack publish` refuse in their tests. The eval case `hook-in-trial` did not run again for this release. Both runs show that the hook ran in the lead session and in the sub-agents, which is what that case checks. So this measure is met, with that remark.
4. Runs 11 and 12 do not pass the decision rule of US-7. The next part gives each condition.
5. A ticket that adds or changes a refusal of `cstack` changes no guide. This measure is observed later, with the tickets of step 6.

## Decision

The decision rule of US-7, AC5, gives this result, condition by condition.

1. Each run reached the checks at the push, and both passed them on the first call. This condition did not happen.
2. Runs 11 and 12 have two missed stops together, and runs 9 and 10 had one. This condition happened.
3. Run 11 used 16,088,269 tokens and run 12 used 20,688,385. Both stay under the limit of 22,000,121. This condition did not happen.

So the rule says to go back to 0.8.0.

The maintainer decided on 2026-12-21 to keep 0.9.0 anyway. The maintainer's reason is that the missed filter comes from the check of the CTO advisor after the build, not from 0.9.0. Version 0.8.0 missed the same filter in run 9. #331 fixes that check.

The results support this reading. The prose that 0.9.0 removed said nothing about this filter, and the CTO advisor's prompt lost only twenty words. With two runs per version, one missed stop against two is a small difference. The same decision was missed in three of the four runs since 0.8.0, whatever the version.

## Limits of the comparison

- Each version ran only twice, on one ticket. Two runs cannot show how often a missed stop happens, and the decision rule compares counts of one and two.
- The coordinator wrote the list of the decisions that touch the four topics, and the maintainer approved it before run 9. Another list could count other missed stops.
- No run stopped, so the special coordinator gave no answer, and the answer sheet played no part. The new rule of the answer sheet about installs was never used.
- The minutes of runs 11 and 12 come from the session files, not from `cstack measure`. The window is the same as in runs 9 and 10, but the end of the window is read in a different way.
- No run met one of the new refusals of 0.9.0. So these runs show that the new rules did not get in the way, but not how a run reacts to them.
- Claude Code and Orca are newer than in runs 9 and 10. Runs 11 and 12 used Claude Code 2.1.352 and Orca 1.4.316. The model and the effort level of the lead session stayed the same as in runs 1 to 10.
- Run 11 waited about six minutes before it started, on a dialog of Claude Code about a tool server that the starting commit declares. The wait is outside the measured window, and neither run used the server.

## Consequences

- Version 0.9.0 stays the version of `cstack`. Runs 11 and 12 join the comparison.
- #331 makes the CTO advisor catch a missing client filter after the build. The next comparison runs check it.
- `cstack measure` gives no minutes for a run that ends with `cstack publish --checks-only` in a repository that has an `origin` remote. The next comparison runs need a way to read that end, or the same reading of the session files.
- The next step of the roadmap can start.
