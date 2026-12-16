# ADR-PTP-A: What proves a ticket at the push

Status: accepted, 2026-12-14. Since ticket #259, the run state holds the line "no new behaviour", and the builder records it with `cstack report submit no-new-behaviour`. The notice of a late line and `cstack/src/plan/approved.ts` went away.
Ticket: https://github.com/gambitl/claude-code-stack/issues/223

## Context

Until now, `cstack` proved a ticket unit by unit. Each unit had to show a failing test before its code, and a passing test after it. This proof ran inside the build phase, and it needed many commands and many saved files.

Epic #221 moves the proof to the push. `cstack publish` now runs two checks at every push. This record explains what each check counts, what it refuses, and what the choices cost.

It replaces ADR-PVL-A and amends ADR-PVL-C. That happened when ticket #226 removed the checks of each unit.

## What the check of the new tests does

The check lists the test files that the branch added or changed since the merge base and that `HEAD` still holds. It builds one patch that puts back the merge-base version of every other file that the branch added, changed or deleted. Then it runs each listed test file once on that old code, with the variable `CI` set to `true`. A new test proves a change of behaviour when it fails on the old code.

## What counts as a failure

A case that fails with an assertion counts. A case that fails with an error that is not an assertion also counts, for example a call to a function that does not exist yet. A new function is a normal change of behaviour, so its test fails with such an error on the old code.

`cstack` tells the two apart with the report of the test run. A case counts as a failure with an error when its report holds `<error>`. It also counts when its report holds a `<failure>` whose type is a name that ends with "Error" and does not contain "Assertion". Every other failing case is an assertion failure.

An old test case that fails on the new code is only information. The summary and the pull request list it, and it never blocks the push. The reason is that a ticket can change a behaviour on purpose, and then an old case rightly fails. The user reads the list and decides.

## A ticket with no new behaviour

Some tickets add no behaviour, for example a ticket that only removes code or renames a word. No test can fail on the old code for such a ticket.

The plan can say so with the line `No new behaviour: <the reason>`, alone on its line, in the section `## Implementation units`, above the first unit. With that line, the push goes on, and the check of the new tests does not run. The summary and the pull request always give the reason.

When the plan as it was in its first approved commit did not hold the line, the summary also says that the line came after the approval. The user can then see that the line was a late choice. A small reader of the approved plan stays in `cstack/src/plan/approved.ts` for this.

## A branch with no test file

When the branch adds or changes no test file, and the plan has no such line, `cstack publish` refuses the push with exit code 1. The message names the two ways out. The first is a test that fails on the old code. The second is the line for a ticket with no new behaviour.

## No settings for tests

When the settings have no `testCommands`, the check of the new tests does not run. `cstack publish` says so in one line and in the pull request, and it goes on, as the full suite already does. When the settings have `testCommands` but no per-case report, and a test file must run, the check stops with exit code 3.

## Why both checks run at every push

The check of the new tests runs first. When it finds no failing case, the check of the old tests still runs before the refusal. The summary then shows both results, and the user fixes everything in one round. A stop of either check, such as exit code 3 or 5, ends the command at once.

## The section in the pull request

Both checks write the same section of the pull request. The section sits between two hidden HTML comments that mark its start and its end. When `cstack publish` creates the pull request, the body is the body of the plan, a blank line, and the section. When the pull request exists, `cstack publish` replaces only the text between the markers, or adds the section at the end when the markers are missing. The rest of the body stays as the user wrote it. The edit uses `gh pr edit` on GitHub and `glab mr update` on GitLab.

When the edit fails after the push, the push stays. `cstack publish` exits with 5, says that the section is out of date, and the next push tries again.

## The option `--checks-only`

The comparison runs in a sandbox that has no forge. For these runs, `cstack publish --checks-only` runs the two checks, prints their lines, writes their results into `publish.json`, and stops. It stops before it looks for the forge. It never updates the branch, never runs the whole suite, never pushes, and never reads or changes a pull request. It exits with 0 when both checks would let the push go.

## Consequences

- A ticket that only removes something needs the line `No new behaviour:`, or a test that proves the removal.
- A change of `vitest.config.ts` or of a dependency changes what runs on the old code, because the check puts back only the files that the branch changed.
- A helper file of the tests runs with the old code but gives no case, so it never proves anything by itself.
- Each push takes longer when the branch has many test files, because each file runs once on the old code.
- The user, and not `cstack`, decides what a failing old case means.
