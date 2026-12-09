# ADR-RLC-C: Where a comment waits for the pull request

Status: accepted, 2026-12-09.
Ticket: https://github.com/gambitl/claude-code-stack/issues/168
Epic: https://github.com/gambitl/claude-code-stack/issues/160

## Context

In the document phase, a run writes comments on its ticket. That phase comes before the publish phase, which pushes the branch and opens the pull request. So a comment written in the document phase cannot hold the link of the pull request.

Runs of earlier tickets had to leave such comments out. The audit, which checks the steps of a run, had no way to see this case.

We need a place where a comment can wait until the pull request exists. We also need to say who posts it.

## Options

1. A line of the "Documentation" section of the plan file. The executor would write the text there, and the publish phase would post it. This needs no new file. But the plan file is a document for people, and `cstack publish` would have to parse free text out of it.
2. A file that a `cstack` command keeps in the run folder. The executor hands the text to `cstack tracker comment --after-publish`, which saves it. `cstack publish` reads these files and posts them. This keeps the text out of the plan and gives `cstack publish` a shape it can read without guessing.
3. The notes of the executor. The executor would remember the comment and post it after the pull request opens. This asks an agent to remember a step, and the audit could not see it.

## Decision

We use option 2.

- `cstack tracker comment --after-publish` saves the text as `comments/<key>.json` in the run folder. It posts nothing. A ticket has at most one waiting comment.
- The text may hold the placeholder `{pull-request}`. `cstack publish` replaces every one with the link of the pull request.
- `cstack publish` posts each waiting comment once, after the checks of the pull request are green. It records each post in `publish.json`, so a second run never posts the same comment again.
- When the checks fail, nothing is posted, and the error output names the waiting comments.
- When a post fails, the other comments are still posted. The failed one waits for the next `cstack publish`, and the command exits with 5.
- `cstack audit` shows one line for each waiting comment, as done or skipped, from `publish.json`.

## Consequences

A comment that needs the link of the pull request now reaches the ticket, and the audit can see it.

One risk stays. A tracker can answer a post with an error after it already saved the comment, as GitHub once did with a 504 answer. `cstack` does not read the comments of a ticket, so the next `cstack publish` posts that comment again. A ticket can then show the same comment twice. We accept this, because a duplicate comment is harmless and rare. The promise is that a comment which `cstack publish` recorded as posted is never posted again.

The text of exit code 5 in the manifest and in the publish guide does not yet say that a failed comment post also uses it. Another ticket rewrites that text, so a follow-up adds the case.
