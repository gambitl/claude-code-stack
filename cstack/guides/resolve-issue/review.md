<!-- mandatory steps
action: write-impact-notes
helper: resolve-issue:code-reviewer-deep correctness
helper: resolve-issue:code-reviewer-deep security
helper: resolve-issue:code-reviewer conventions
helper: resolve-issue:code-reviewer-simplicity
action: write-review-findings
action: run-test-commands
command: cstack next --done review --plan <plan file>
-->

# Review

In this phase you review the whole diff of the branch against its target. The settings that `cstack next` printed above this guide apply. They win over any default here.

## Impact notes

1. For every symbol the branch changed or deleted, search the whole repository for its name, including its callers, its tests, fixtures, and mentions inside strings and Markdown files. What depends on it outside the diff breaks if the change is wrong. The tests that you find exercise the change.
2. For every changed file, run `git log --full-diff --format= --name-only -n 30 -- <file> | sort | uniq -c | sort -rn`. It lists the files that usually change with it.
3. Check each outside dependent and each usual companion that the branch left untouched. Fix it or explain why it is fine.
4. Read the `WHY:` and `DECISION:` comments and the decision records named in the changed files. A conflict with a recorded decision is a finding.
5. Write the impact notes into the plan file's "Review log".

## Four reviewers

Launch four fresh reviewers. Give each one the conventions file path, the whole branch diff against its target, the impact notes and one focus.

- `resolve-issue:code-reviewer-deep`, with the focus correctness and bugs.
- `resolve-issue:code-reviewer-deep`, with the focus security. It checks authorization on every new or modified endpoint, parameterised queries, transactions and idempotency, no secrets, and no stack traces in error responses.
- `resolve-issue:code-reviewer`, with the focus conventions and abstractions.
- `resolve-issue:code-reviewer-simplicity`, which looks for code the change did not need. Give it the plan file path too, so it knows what the ticket asks for.

Give the reviewer of correctness and the reviewer of security the negative criteria of the ticket too. Read them with `cstack plan section "Negative criteria" --plan <plan file>`, and paste the lines of the section, word for word, into the brief of each of them. Ask each of them to find, for each criterion, the code that enforces it and a test that fails without that code. A criterion that lacks one of them is a finding, whatever its confidence score. When the section holds the word `none`, tell them that the ticket has no negative criterion.

Write their findings into the plan file's "Review log".

## Fix

Fix every bug, security issue and broken convention. Fix the other findings when the fix is cheap. Most simplicity findings are cheap, because they remove code. Record the rest as follow-ups.

When a fix would go against a line of `## Decisions` or `## Facts`, do not make it on your own. For a bug, a security issue or a broken convention, return a needs-decision report with the finding and the line. Record any other such finding in the "Review log" as declined, with the line.

The fixes are ordinary commits, written in the commit format of the conventions file. They do not carry the `Cstack-Unit` trailer, because they are not units.

Then run the tests. Run first the tests that the impact notes list. Then run the commands of the `testCommands` setting. Skip `testCommands.endToEnd`, because `cstack publish` runs it before the push. Review tools of the harness may run in addition, and never instead.

## End of the phase

The "Review log" must be filled. Run `cstack next --done review --plan <plan file>` in the same shell call as the last command of the phase, or in the same answer as its last edit, as your prompt says.
