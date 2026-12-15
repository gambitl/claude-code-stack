# ADR-ART-C: When a run stops for the maintainer

Status: accepted, 2026-12-15.
Ticket: https://github.com/gambitl/claude-code-stack/issues/251
Epic: https://github.com/gambitl/claude-code-stack/issues/245
Specification: [`docs/projects/agents-run-the-ticket.md`](../projects/agents-run-the-ticket.md)

## Context

A stop is a moment when a run waits for the answer of the maintainer. A run of version 0.7.0 stops often. Every run stops at least twice, at the question round and at the approval gate. It can stop again for a blocked ticket, and again for the questions after the build.

The maintainer leads like a CTO, which means they give goals and do not micromanage. They want to see the approach, or to get a question, only for four topics. These are an architecture decision, a shared structure, the algorithmic complexity and a strong security decision. A ticket that reaches its pull request with no question is the normal case.

Some terms come back often, so here is what each one means. A moment is a point of the run where the CTO advisor reads the work: `before-code`, before the build, or `after-build`, after it. A verdict is the answer of the CTO advisor at one moment of the run. The CTO advisor is an agent that did not write the approach. A missed stop is a decision on one of the four topics that the agents took alone. The run state is the file `state.json` that only `cstack` writes. The page is the short markdown text that replaces the plan file.

[ADR-ART-D](ADR-ART-D-the-shape-of-a-run.md), written by the same ticket, describes the four phases of a run. This record does not repeat them. It only says when a run stops. ADR-ART-A and ADR-ART-B, which other tickets write later, have no link here.

## Decision

### When a run stops

A run stops for the maintainer only for a decision on one of the four topics, or for a blocked ticket. A choice outside the four topics never stops a run. The agents take it alone and write it on the page.

A decision that is already locked is never a stop. Four things lock a decision. The first is the CTO review block of the ticket. The second is the decisions of the parent project. The third is a linked decision record. The fourth is an earlier answer of the maintainer.

A question for a person outside the run is not a stop. It goes on the page, and the maintainer decides whether to send it. It never reaches the text of the pull request before the maintainer has seen it. When the work cannot go on without such an answer, the ticket is blocked.

### The four topics and their limits

An architecture decision is a choice about how the system runs or where it keeps its data. The ticket and its records do not settle it, and it would cost more to undo than the ticket costs to build. It covers a new process, service or background job. It covers a new place or format for data kept between runs, and a new call to an outside service. It also covers work that runs at the same time where it ran one after the other. A ticket that adds a background process that watches GitHub stops. A ticket that splits a command into three files inside its module does not stop.

A shared structure is something that other tickets will build on. A shared component, a boundary between modules, a public interface and a data schema are shared structures. A stop is due when a choice creates or changes one. Code written inside an existing structure is not a reason to stop. A ticket that adds a field to the run state that other commands read stops. A ticket that adds a private helper function inside one command file does not stop.

For the algorithmic complexity, this record sets no fixed rule. The CTO advisor forms its own opinion on whether the complexity of the approach is a decision that the maintainer must take. It gives its reason in the verdict. An approach that compares each commit of a branch with every other commit would most likely stop a run. An approach that sorts the files of a branch would not. Both examples only illustrate that judgment. They are not a rule.

A strong security decision is a choice about who may do what, such as sign-in and rights. It can also be about secrets, one client's data seen by another, outside input that is run or stored, or a new outside dependency. A ticket that adds a new runtime dependency to `cstack` stops. A ticket that escapes a value in an error message does not stop. The agents fix every other security problem without asking.

### A blocked ticket

A ticket is blocked when it is impossible or contradicts itself, or when its approach proves impossible. Four cases are blocked tickets. The first is front-end work without an approved design. The second is a hand-written ticket that misses a section, found in the understand phase. The third is a third verdict `send-back`, as the next subsection explains. The fourth is work that cannot go on without an answer that only a person outside the run can give. The page of a blocked ticket says what blocks it and what would unblock it.

### The verdict before the code

At the moment `before-code`, the CTO advisor reads the page and the ticket. It gives exactly one verdict. The verdict is `go`, `stop` or `send-back`.

With `go`, the build starts and nobody asks the maintainer.

With `stop`, the verdict names the decision on the four topics. The page then starts with that decision, its options and a recommendation. The run waits. The answer goes into the run state, and the run goes on. When the approach holds several such decisions, the one stop lists each of them. Its topic is the topic of the first one.

With `send-back`, the approach does not do what the ticket asks. The lead session fixes the approach without the maintainer. The lead session is the Claude Code session in which the maintainer starts the run. Then the CTO advisor reads the page again. The lead session fixes the approach after the first and the second verdict `send-back`. A third verdict `send-back` stops the run as a blocked ticket, with the topic `blocked`, because the approach and the ticket still disagree. After the maintainer answers this stop, the lead session fixes the approach as the answer says, and the CTO advisor reads the page again. The lead session counts the verdicts `send-back` of the moment `before-code` itself, from the run state. `cstack` does not enforce this limit, because it imposes only the five protections that [ADR-ART-D](ADR-ART-D-the-shape-of-a-run.md) lists.

### When the CTO advisor fails

The CTO advisor fails when it ends without a verdict, for example because it cannot read the page. It also fails when it cannot be launched. The run then stops and asks the maintainer what to do. The maintainer can ask to run the advisor again, to stop the run, or to go on without a verdict.

The lead session opens this stop with `cstack report submit question --topic advisor-failed`. Only the answer to go on without a verdict takes the place of the verdict. When the maintainer asks to run the advisor again, the check phase closes on the new verdict.

This stop counts in the measure in a special way. `cstack measure` counts it among the stops. Success measure 2 of the specification counts the stops on the four topics and the blocked tickets of a run. It reports this stop apart, by hand, as a failure of a tool and not as a stop on a topic.

### The stops of the build

The builder is the agent that builds the ticket from the page. It stops only for a decision on the four topics that the page does not settle, or for a blocked ticket. It takes every other choice alone. It writes each one on the page as a decision taken alone.

The builder records its stop with `cstack report submit question --topic <topic>`. It gives the question, its options and a recommendation. Then it returns its `stop` report. [ADR-ART-D](ADR-ART-D-the-shape-of-a-run.md) says how the build goes on after the answer.

### The reading after the build

The moment `after-build` comes at the end of the build phase, after the independent reviewer has reviewed the branch. The CTO advisor reads the page, the decisions taken alone and the diff of the branch. It states the real complexity and the scalability. It flags each decision on the four topics that the agents took alone. Each flagged decision is a missed stop.

The advisor gives exactly one verdict. The verdict is `go` when it finds no missed stop. The verdict is `stop` when it finds one or more. The one stop lists each missed stop, and its topic is the topic of the first. The advisor never gives `send-back` after the build. The approach is already built, and a fault of the code is the work of the independent reviewer.

A missed stop comes first on the page. The run does not push before the maintainer answers, because `cstack publish` refuses the push while a stop waits.

When the answer keeps the decision, the lead session closes the build phase and the run goes on. When the answer changes the decision, the build phase is still open. The builder changes the code. The independent reviewer reviews the branch again. The CTO advisor reads the code again before the phase closes. The close check of the build phase refuses a review that is older than the code.

### A stop in an Orca worker

Orca is the app that runs several agent sessions side by side. An Orca worker is one of these sessions. When the run is an Orca worker, every stop goes to the coordinator. The coordinator is the maintainer's own session in the main checkout. It asks the maintainer with the question tool of its own session, as it does today.

### The words of the run state

The moments are `before-code` and `after-build`. The verdicts are `go`, `stop` and `send-back`. The topics are `architecture`, `shared-structure`, `complexity`, `security`, `blocked` and `advisor-failed`. The word `advisor-failed` serves only the stop after a failed CTO advisor. ADR-ART-B, which ticket #252 writes, uses the same words.

### What this record reverses

This record reverses three settled decisions of `cstack/skills/resolve-issue/settled-decisions.md`. The first is the single approval gate. The second is the rule that blocking questions are answered before the plan. The third is the two blocks shown in full. The question round, the approval gate, the briefing and the question round after the build go with them.

One protection of the second decision stays. A question for a person outside the run is still not a stop, as the first subsection says.

Two settled decisions become cases of a blocked ticket. They are the front-end units without an approved design and the hard stop on a hand-written ticket that misses a section. The stops that the coordinator relays stay.

## Reasons

The limit of an architecture decision is narrow on purpose. A narrow limit keeps most runs free of stops. A broad limit would stop almost every ticket that touches two modules.

The complexity is left to the judgment of the CTO advisor. The maintainer chose this, because a fixed rule cannot fit every repository.

A run can fix the approach twice after a `send-back`. Two fixes leave room to correct a point that the first fix missed. A third `send-back` shows that the approach and the ticket still disagree, so the maintainer must look at it.

The sixth word `advisor-failed` keeps a failure of a tool apart from a real blocked ticket. This keeps the measure honest.

The CTO advisor gives one verdict per moment. This keeps the close of the check phase simple, and the maintainer answers each stop once.

The verdict `send-back` has no use after the build. The approach is already built, and a fault of the code belongs to the independent reviewer.

## Consequences

Ticket #254 accepts the six topic words. Ticket #252 lists them in ADR-ART-B.

Ticket #256 writes the limits of the four topics and the verdicts of each moment into the prompt of the CTO advisor.

Ticket #257 writes the stops of the build into the prompt of the builder.

Ticket #262 closes the check phase as ADR-ART-D says. It also opens the stop after a failed CTO advisor.

Ticket #261 adds this record to `settled-decisions.md`.

`cstack measure` prints one total of all stops. So the coordinator sets the stops `advisor-failed` apart by hand in the comparison runs 9 and 10 that the specification names.
