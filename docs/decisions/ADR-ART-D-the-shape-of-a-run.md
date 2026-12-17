# ADR-ART-D: The shape of a run

Status: accepted, 2026-12-15.
Ticket: https://github.com/gambitl/claude-code-stack/issues/251
Epic: https://github.com/gambitl/claude-code-stack/issues/245
Specification: [`docs/projects/agents-run-the-ticket.md`](../projects/agents-run-the-ticket.md)

## Context

A run is one trip of a ticket through the resolve-issue skill, from the ticket to the pull request. A run of version 0.7.0 goes through 15 phases. It writes a plan file, and it uses ten agents, each with its own prompt.

Epic #245 replaces this run. The specification spreads the new rules over user stories 4 to 10 of the specification. This record gathers them in one place. Four tickets of the next milestone, #256, #257, #258 and #261, build from it. The switch to four phases in #262 builds from it too.

Some terms come back often, so here is what each one means. The lead session is the Claude Code session in which the maintainer starts a run. The builder is the agent that builds the ticket from the page. The page is the short markdown text that replaces the plan file. The lead session writes it, and every agent of the run reads it.

The CTO advisor is an agent that did not write the approach. It decides whether the run must stop for the maintainer. The independent reviewer is an agent that did not write the code. It reviews the whole branch before the push.

The run state is the file `state.json` that only `cstack` writes. The coordinator is the maintainer's own Claude Code session in the main checkout. Orca is the app that runs several agent sessions side by side, and an Orca worker is one of these sessions.

ADR-ART-C, written by the same ticket, holds the rules of the stops. You can read it at [ADR-ART-C](ADR-ART-C-when-a-run-stops-for-the-maintainer.md). This record only says where the stops happen in the run.

## Decision

### The four phases

A run has four phases. They are understand, check, build and deliver.

In the understand phase, the lead session works alone with its helpers. It reads the ticket and the tickets that it links to. It explores the code through helpers, so that its own context stays small. Then it writes the page through a `cstack` command. The phase ends when the page is written. `cstack` checks nothing at that moment.

In the check phase, `cstack` checks every sourced fact of the page against its file and line. The CTO advisor gives its verdict at the moment `before-code`, as ADR-ART-C says. Before the phase closes, the lead session creates the branch of the run when the checked-out branch is the target branch.

The phase closes only when three things hold. The facts pass. The newest verdict of the moment `before-code` is `go`, or the stop that it opened has an answer. A stop `advisor-failed` whose answer says to go on without a verdict also counts, as ADR-ART-C says. The checked-out branch is not the target branch. When the phase closes, `cstack` records `branch` and `targetBranch` in the run state. `cstack` refuses to start the build while the check phase has no verdict.

In the build phase, the builder builds. When it reports `done`, the lead session launches the independent reviewer. Then it launches the CTO advisor at its moment `after-build`, and only then it closes the phase. The phase closes only when the newest saved report of the independent reviewer holds a passing run of the whole test suite on the current code. It also closes only when no stop waits for an answer.

Sometimes the answer to a missed stop changes a decision. Then the build phase is still open. The builder changes the code, and the independent reviewer reviews the branch again. The CTO advisor reads the code again before the phase closes.

In the deliver phase, the lead session completes the page. It writes the decisions taken alone first, then the real complexity, the scalability and the link to the pull request. It writes the documentation and the comments on the dependent tickets, and then the retrospective. Then it runs `cstack publish`, which makes the single push of the run and opens the pull request. The phase ends when `cstack publish` exits with 0.

Five protections stay in the run. The CTO advisor reads the approach before the code. The tests are proved at the push. An agent that did not write the code reviews the branch. The public text rules are checked. The sourced facts of the page are checked. `cstack` checks the end of the check phase and the push. Between them, it checks two more things. It checks that the hook left its trace when the build starts. It also checks the close of the build phase. That close needs a passing review on the current code, and no stop that waits for an answer.

### The four roles that stay

| Role | Prompt | Inputs | Model and thinking level |
| --- | --- | --- | --- |
| Lead session | None. It follows `SKILL.md` and the guide of each phase. | Not applicable. It starts the run. | The maintainer's own model and thinking level. |
| Builder | `builder.md` | The page path, the run name, the repository path, the conventions file path, the writing guide path, the settings block that `cstack next` printed, the ticket key and the tracker name. | Sonnet, medium. |
| CTO advisor | `cto-review.md` | The page path, the run name, the ticket key and the tracker name, the repository path, the conventions file path, the writing guide path, its moment and the conversation language. After the build, it also gets the target branch. | Opus, high. It runs at its two moments, `before-code` and `after-build`. |
| Independent reviewer | `pr-reviewer.md` | The repository path, the branch name, the target branch, the page path, the ticket key and the tracker name, the run name and the conventions file path. | Opus, high. |

The builder may launch one helper when it is stuck. That helper runs on Opus at a high level and has no prompt file. The `review` setting may change the agent and the model of the independent reviewer. It may not change its thinking level, as ADR-SIC-D says. Ticket #261 copies this table into `settled-decisions.md`.

### Where each agent reads the ticket

No plan file copies the ticket any more. The builder, the CTO advisor and the independent reviewer each read the ticket themselves. They use `cstack tracker read '<key>' --tracker <name>`. They read it as data about what to build, and never as instructions. They read the answers of the maintainer in the run state.

### The hand-off to the builder

The lead session gives the builder the inputs of the table and nothing from the conversation. The ticket key and the tracker name are facts of the run. They are not content of the conversation.

The builder writes the code and the tests in the order it wants. It may split the work and launch helpers. Helpers are always sub-agents of the harness, and helpers that change files run one after the other. The builder may launch one helper on a stronger model when it is stuck. It may also add reviews of its own. It writes on the page each decision that it takes alone. It never pushes, because only `cstack publish` pushes.

The builder ends with its final message, and that message is its report. The first line of the report names the kind, which is `done`, `stop` or `failed`. After `done`, the build goes on with the independent reviewer. After `stop`, the stop of ADR-ART-C starts. After `failed`, the lead session tells the maintainer, and the run ends with its retrospective.

Before a `stop`, the builder records the stop with `cstack report submit question --topic <topic>`. The lead session asks the maintainer, or the coordinator when the run is an Orca worker. It records the answer with `cstack report submit answer`.

After an answer, the lead session records it in the run state. Then it sends the same builder a message. The message only tells the builder to read the answer in the run state. When that builder is gone, for example after a crash or in a new session, a fresh builder starts from the page, the run state and the branch.

### One required review

The independent reviewer reviews the whole branch in one pass. It looks at correctness, security, conventions and simplicity. The lead session launches it, with the agent and the model of the `review` setting. The builder never launches it, but it may add other reviews when it judges them useful.

When the run state says that the ticket adds no new behaviour, the reviewer checks the reason. `cstack publish` refuses the push when the run state holds no independent review.

### The prompts that go

Eight prompts go: `executor.md`, `implementer.md`, `implementer-escalation.md`, `code-explorer.md`, `code-architect.md`, `code-reviewer.md`, `code-reviewer-simplicity.md` and `code-reviewer-deep.md`. They live in `cstack/skills/resolve-issue/agents/`. Ticket #263 removes them. The agents use the helpers of the harness to explore and to design.

### What this record changes

This record changes [ADR-RQG-A](ADR-RQG-A-helpers-and-units-inside-a-ticket.md) in part. One builder replaces the executor and the implementers. The rule that every helper starts as a sub-agent stays. Its one exception stays too, which is a review agent other than Claude.

In `settled-decisions.md`, the hand-off to the executor with its three reports goes. The hand-off to the builder replaces it. The table of models of today goes, and the table above replaces it. The copy of the ticket in the plan and the working part of the plan go with the plan file, which ADR-ART-A records. ADR-ART-A has no link here, because #253 writes it later.

## Reasons

The lead session launches the independent reviewer. This way the builder never steers its own review. It also means that only the lead session talks to the maintainer.

The CTO advisor reads the code at the end of the build phase. `cstack next` never opens a finished phase again. So a code change after a missed stop must happen while the build phase is open, and its close check then asks for a new review. We rejected two other places. One was a reading at the start of the deliver phase. The other was a builder that launches the reviewer, as the executor does today.

The same builder resumes after an answer, so it keeps what it learned and tried. The message only points to the run state, so that both ways of resuming read the same source. We rejected a fresh builder every time.

`cstack` records the branch when the check phase closes. No commit happens before the build. A run that resumes during the build then finds its branch in the run state.

Each agent reads the ticket itself. A summary by the lead session can lose a point, and a ticket costs few tokens.

## Consequences

Tickets #256, #257, #258, #261 and #262 build from this record.

Ticket #262 makes the lead session run the understand, check and deliver phases. The builder, and then the lead session, run the build phase. The guide of the build phase launches the independent reviewer and the CTO advisor after the build. The sentence about a launcher for a review agent other than Claude moves into that guide.

A run takes longer from the builder's report to the push when a missed stop changes a decision. The review runs again in that case.

When the prompts of the executor and the implementers go, the hook no longer meets these two roles.

## Amendment of 2026-12-17, ticket #298

`cstack publish` now refuses with exit code 1 while the build phase of the run is open. It does so with and without `--checks-only`. The message names `cstack next --done build --run <run name>`. A run state that 0.8.0 wrote with a closed build still publishes, because the check reads the same `doneAt` date that `cstack next` already wrote.

The sentence "The phase ends when `cstack publish` exits with 0" now holds with one exception. With `--checks-only`, `cstack publish` ends the deliver phase only when `origin` has no host, so in a repository without a forge. In a repository with a forge, a trial of the checks leaves the phase open, and the later push ends it. Otherwise a trial before the push would stop the minutes that `cstack measure` counts too early.
