# ADR-RLC-A: Version 3 of the plan format

Status: replaced by [ADR-PTP-B](ADR-PTP-B-plan-format-version-4.md) on 2026-12-14. It was accepted on 2026-12-11.
Ticket: https://github.com/gambitl/claude-code-stack/issues/169
Epic: https://github.com/gambitl/claude-code-stack/issues/160

This record changes [ADR-RQG-B](ADR-RQG-B-plan-format-version-2.md) in part. A plan file now starts with `Format: cstack-plan/3`. The other rules of ADR-RQG-B stay as they are.

## Context

The plan of a run has a section, `## Decisions`, with one line for each decision. Some lines say how the code must behave. This record calls them behaviour rules. The plan also splits the work into units, and each unit names its test cases.

In the runs of #86, #89, #100, #112 and #118, a behaviour rule had no test case, so a bug went through to the review. In the runs of #66 and #108, a unit built a rule that belonged to a later unit, so the test of that later unit could not fail first. A sentence of the planning guide asked for a named case for each rule, but nothing checked it.

A check can only find a rule that forgot its reference if every line of `## Decisions` says what it is. So the format must tell a behaviour rule from a decision of another kind.

## Options

1. **A fixed ending of the line.** A behaviour rule ends with `Built by Unit <n>: <the case>`. Every other line ends with `Not a behaviour rule.` The reader reads the ending, as it reads the source of a fact. This adds one small reader and one check, and a few words to the guides.
2. **A new line of the unit.** Each unit lists the rules that it builds. This needs numbered rules in `## Decisions`, a new kind of unit line with its own place in the order, and the same mark on every other decision.
3. **A new section.** The plan gets a section that maps rules to units. This adds a section to every plan, to the template and to the reader, and the lines of `## Decisions` still need the mark.

## Choice

We chose the first option. The user chose it on 2026-12-11.

The reader gives each line of `## Decisions` one of three kinds: a rule with its unit and its case, a line that is not a behaviour rule, or a line with neither ending. The check at the close of the plan refuses a line with neither ending. It also refuses a rule whose unit the plan does not have, and a rule whose case the unit does not name on a `Test` line. A case also counts as named when it differs from the case of the unit by one final full stop.

`cstack` refuses a plan of version 2 for a run and names the last release that reads it, which is 0.5.0, as #98 did for version 1. `cstack audit` and `cstack measure` still read a plan of version 2.

## Reasons

- The fixed ending adds the least code and the fewest words.
- Because every line must carry an ending, a rule cannot hide by forgetting its reference.
- The message of each refusal names the line and says what to add.

## Consequences

- The check runs once, at the close of the plan. A line added after that moment is not checked.
- The mark `Not a behaviour rule.` is a risk, because a writer can put it on a real rule. The planning guide names both endings so that a writer chooses with care.
- Runs in progress must finish before the upgrade. The release notes of the next release need to ask users for that.
- The reader does not skip lines inside a fenced block of `## Decisions`, so each such line needs an ending.
