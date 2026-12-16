# ADR-ART-B: What the run state holds

Status: accepted, 2026-12-16. It changes [ADR-SIC-B](ADR-SIC-B-run-state.md) in part.
Ticket: https://github.com/gambitl/claude-code-stack/issues/252
Epic: https://github.com/gambitl/claude-code-stack/issues/245
Specification: [`docs/projects/agents-run-the-ticket.md`](../projects/agents-run-the-ticket.md)

## Context

The run state is the folder where `cstack` keeps the facts of one run. [ADR-SIC-B](ADR-SIC-B-run-state.md) put this folder under the common git folder and named it after the plan file. The common git folder is the one that all worktrees of a repository share.

The plan file goes away in this project. A folder named after a file that no longer exists makes no sense. The run needs a name of its own. The agents also need a place to write the stops and the verdicts of [ADR-ART-C](ADR-ART-C-when-a-run-stops-for-the-maintainer.md), and a way to write them.

Two tickets code against this record. One builds the records described below, and the other builds the lookup of the run for the commands of A2. This record is the contract between them, so each point is written down.

## Decision

### The name of a run

A run takes the name of its ticket key. The tracker key `#245` and the number `245` name the same run, which is `245`. A key such as `ABC-12` stays as it is. A name is refused when it ends with `.md`, when it breaks the rule for file names of the plan, or when it is longer than 32 characters. A name that holds `..` anywhere is refused too, so a run name can never lead out of the folder `runs/`.

The run folder is `<common git folder>/cstack/runs/<run name>/`. The file `current-run` in the git folder of each worktree holds the run name, and nothing else.

### The option `--run`

The commands `cstack report submit`, `cstack marker fix`, `cstack publish` and `cstack tracker comment` take `--run <name>` instead of `--plan <file>`. Without `--run`, a command uses the current run of the worktree. `cstack next` is the only command that still takes `--plan`, and only while the run has a plan file. The tickets that remove the plan file also remove this option.

A command that looks for a run gets back four things. They are the repository root, the run name, the run folder and the state. Every later command uses this one lookup.

### Version 2 and the refusal of version 1

The file `state.json` holds `"format": "cstack-run/2"`. Two fields are new. The field `run` holds the run name, and the field `ticket` holds the key as the user gave it. The field `plan` becomes optional.

A run of version 1 is refused, and `cstack` never migrates it. The command exits with code 3. The message names the `cstack` version that wrote the run, or 0.7.0 when the file does not say it. It tells the user to finish the run with that version. A `current-run` file that names a plan file counts as a run of version 1. The hook then asks the user, as it does for any run file it cannot use. The folder of an old run is never changed and never deleted.

A second start of a run with another plan file is also refused. `cstack next --done ticket --run <key> --plan <file>` exits with code 1 and writes nothing when the run exists and its state names another plan file. The message says which plan file the run holds, and where its folder is. It tells the user to resume that run, or to delete its folder by hand to start again. It suggests no other name, because the run name is also the ticket key that later commands read. When the state names the same plan file, the run goes on.

### The records of the run state

The file `state.json` holds the times of the run and the records of the agents.

A stop has a number, a time, a topic and a question. A stop that comes from a verdict of the CTO advisor also has the moment of that verdict. When the maintainer answers, the stop holds the answer, with its time and its text.

A verdict has its moment, its value, its time and its text. A verdict `stop` also has the number of the stop that it opens.

The line "no new behaviour" has its reason and its time. It is a record too, so the run state can show that a ticket had no new behaviour and why.

The fields `branch` and `targetBranch` hold the branch of the run and the branch that its pull request goes into.

The words are the ones of ADR-ART-C. The moments are `before-code` and `after-build`. The verdicts are `go`, `stop` and `send-back`. The topics are `architecture`, `shared-structure`, `complexity`, `security`, `blocked` and `advisor-failed`. The word `advisor-failed` serves only the stop that the lead session opens after a failed CTO advisor.

### How the agents write the records

The agents use `cstack report submit`. It gets new kinds: `go`, `stop`, `send-back`, `question`, `answer` and `no-new-behaviour`. It also gets two options, `--moment` and `--topic`. No new command is added.

This works with what exists. The report command already reads a checked text from standard input. The hook already lets a single `cstack` command through. So an agent needs no other tool to write a record.

### What stays outside

The pull request stays in `publish.json`, and the review stays in `reports/`. The run state of the specification is the whole run folder. The file `state.json` is only the part of it that holds the times and the new records.

### The measure command

`cstack measure` no longer warns about the leftover markers of a run. It found the run folder from the plan file name, and a plan file no longer names a run folder. The ticket that moves `cstack measure` to the run state brings the warning back. Until then, the warning is missing on purpose.

## Reasons

A ticket key is short and the user already knows it. The agents of A2 also give the run name to the tracker, so a name that is not a key would break them. This is why the refusal of a second start suggests no other name.

Refusing version 1 is simpler than migrating it. A run lasts hours, and the maintainer finishes the old ones with 0.7.0. A migration would be code for a case that disappears by itself.

Using `cstack report submit` for the new records adds no command and no hook rule. The checks of the report command, such as the checked text, apply to the new kinds without more code.

Dropping the warning of `cstack measure` costs one missing hint for a short time. Looking through every run folder for the plan file would add code that the next ticket deletes.

## Update of 2026-12-16

A verdict `stop` keeps the number of the stop that it opens, so the check phase can find the answer to that stop. The option `--plan` of `cstack next` is gone, because a run starts with `--run <key>` alone. The hook also guards who records a verdict or an answer: the main session cannot record a verdict, and a sub-agent cannot record an answer.

Ticket #263 removed the optional field `plan` of the run state, because no code writes or reads it any more. The format keeps its name `cstack-run/2`, because no released version of `cstack` wrote it. A state that still holds a `plan` key is read, and the key is ignored.

## Consequences

The tickets of A2 read a run by its name, and they find the records in `state.json`. The ticket that builds the records only adds fields to version 2, so the version does not move again. No release lies between the two tickets.

A run started with 0.7.0 cannot finish with a later version. The release notes say so.
