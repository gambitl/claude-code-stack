# Phase `deliver`: complete the page, write the retrospective, publish

In this phase you finish the written part of the run, then `cstack publish` pushes the branch once and opens the pull request. The settings that `cstack next` printed above this guide apply. They win over any default here. Write every text as `writing.md` in the skill folder asks, in the `recordsLanguage` setting.

Only `cstack publish` pushes. It ends this phase itself when it exits with 0, so you never run `cstack next --done deliver`.

A run can also end here with no pull request. That happens when the ticket is blocked and the user keeps it blocked, when the user asks to stop the run, and when the builder failed. Then do the part "The retrospective" and the part "Report the end of the run". Skip every other part.

## Complete the page

Open the page from the folder that `cstack page save` printed, with the Read tool. Store it again with `cstack page save <file> --run <run name>` after each change.

Fill the section `## Pull request`. Write a line `Title: <title>`, then the body in a block that opens with four backticks and the word `markdown` and closes with four backticks. The title follows the commit format of the conventions file.

Write the body for a reviewer who did not follow the run. Keep it short, because the reviewer reads it before the diff. Say what was built, the key decisions and why, the files touched, and every line of `## Decisions taken alone`. End it with the closing reference that the tracker understands: `Fixes ENG-123` for Linear, `Fixes #123` for GitHub and `Closes #123` for GitLab. When the conventions file says that this reference does not fire on the target branch, say that the ticket must be closed by hand after the merge.

A question for a person outside the run stays on the page, under `## Questions for a person outside the run`. It never goes into the body.

## Write the documentation

You write in the tracker with `cstack tracker comment`, and in the documentation tool with your own connection. These writes are not commits, so they start no checks. When a comment needs the link of the pull request, write `{pull-request}` where the link goes and add `--after-publish` to its call, so that `cstack publish` posts it once the checks are green.

Write the text of each comment into a file in a temporary folder outside the repository. Post it with `cstack tracker comment '<key>' --body-file <file> --tracker <name>`. When `cstack` exits with exit code `4`, no client can reach the tracker, so post the comment with your own connection instead.

First, add one comment to the ticket. Someone who opens the ticket in six months should understand what happened without reading the code. Say what the pull request body carries, what was left out of scope, and anything that differs from what the ticket asked for.

Second, read the "blocks" relations of the tracker and the `Feeds` footer of the ticket. For every ticket that depends on this one, add a comment that helps it start well. Name the interfaces, schemas, functions or files that it will build on, and where they are. Name the decisions that constrain it and the assumptions that it must not break. Write it for the person or agent who will resolve that ticket. If its description is now wrong, say so, and fix it when the tracker allows it.

Third, record every big decision. A big decision is a choice of architecture, a line of the rules of the brief that changed the design, or an answer that the user gave at a stop. Each one becomes a decision record, or an update to an existing one. A record holds the context, the options, the choice, the reason, the consequences and a link to the ticket. When the repository has no documentation tool, the records go into `docs/decisions/`. Write each decision next to the code it governs as a `WHY:` comment that names the record, for example `WHY: ADR-157 ...`. Write the short name of the record on the same line as `WHY:`. Then update the pages that this change made wrong. Commit the files of the repository on the branch.

Never quote in a comment a question that the build or the reviews raised.

## The retrospective

Write `docs/retros/<YYYY-MM-DD>-<ticket id>.md` from `templates/retro.md` in the skill folder. You write down what this run learned, as evidence and nothing else. You never edit a skill, an agent prompt or the conventions file here, because the `digest-retros` skill does that later, with the user's approval.

Use five sources and no other. The first is the page of the run. The second is the run state, with its stops, its verdicts, its answers and the times of its phases. The third is the git log of the branch, where a fix commit after a review means the build missed something. The fourth is the saved report of the independent reviewer. The fifth is what you saw of the user in this conversation: a correction, a question that had to be asked twice, a recommendation that the user rejected, or a place where the user needed an explanation.

The page, the run state and the report live in the run folder, which is `cstack/runs/<run name>/` inside the common git folder. The command `git rev-parse --git-common-dir` prints the common git folder. The page is `page/page.md` there, and the run state is `state.json`. The report of the independent reviewer is the newest file in `reports/` whose name ends with `-independent-review.json`. Open these files with the Read tool, because the hook refuses a shell command that names the run folder.

- Every heading stays. An empty heading reads "nothing this time". Never invent an item to fill one.
- Every item names a phase, a commit or a place on the page. Quote the page or a commit, never a person. Describe a correction without saying who made it.
- Every "Improve" item ends with one tag: `[skill]`, `[agent prompt]`, `[conventions file]`, `[ticket template]` or `[one-off]`.
- Write at most three "Protect" items, each a specific behaviour that visibly helped, with its evidence.
- Keep the prose under fifteen lines, in full sentences.

Commit the file on the current branch with a `docs` commit. When the run stopped before a branch existed, leave the file uncommitted and say so.

## Publish

Run `cstack publish --run <run name>`. It refuses before a push when something is wrong. Then it brings the branch up to date with its target, pushes, opens the pull request with the title and body of the page, and waits for the checks. Act on its exit code.

### Exit code 0

The checks are green, and the deliver phase is done.

1. Move the ticket to "in review", when the forge did not do it already. Run `cstack tracker move '<key>' --to "in review" --tracker <name>`. Write the key in single quotes.
   - When `cstack` refuses the state name, it prints the names that the tracker accepts. Run the command again with one of those names.
   - When `cstack` exits with 1 because a label is missing, it prints the command that creates it. You never create a label. Keep that command for the retrospective.
   - When `cstack` exits with exit code `4`, no client can reach the tracker. Move the ticket with your own connection instead.
2. Add the pull request link to every decision record that lives in a documentation tool. These are edits in that tool, not commits. A record that lives in the repository does not get the link, because that would need another push.
3. Run `cstack next --run <run name>`. It says that the run is finished. When it prints a "Digest due" notice, keep it, and show it to the user as the very last thing of the run. Do not run the digest in this session.

### Exit code 6

A check failed. Fix it test-first, in a new commit. Add one item to the "Improve" heading of the retrospective in the same commit. Fix a real security finding the same way. Document a false positive in the pull request body. Then run `cstack publish --run <run name>` again. When you cannot make a check green, tell the user which check fails and why.

### Exit code 7

The checks still run. Tell the user that they still run, with the line where `cstack publish` names the comments that still wait.

### Exit code 8

The target branch moved and the update conflicts. The branch was put back as it was. Resolve each conflicting file by keeping the intent of the feature branch on top of the target, as the `integration` setting says: `rebase` or `merge`. Apply any rule that the conventions file gives for files that conflict often. Then continue the update and commit. Run the commands of the `testCommands` setting again. Skip `testCommands.endToEnd`, because `cstack publish` runs it before the push. Then run `cstack publish --run <run name>` again.

A conflict is ambiguous when both sides changed the same logic in ways that cannot both hold. Do not guess. Open a stop with `cstack report submit question --topic blocked --run <run name>`, describe the hunks, and ask the user as at the verdict `stop` of `cstack guide check`. Record the answer with `cstack report submit answer --run <run name>`.

### Exit code 1

Read the reasons. A stop that still waits for an answer leads to a question to the user, as at the verdict `stop` of `cstack guide check`. A reason about commit subjects that do not match `commitSubjectPattern` leads to a question to the user that lists those commits, because only the user may rewrite them. Fix any other reason, and run the command again.

A reason can say that the new and changed tests prove no change, because none of their cases fails on the old code or because the branch adds or changes no test file. Write or fix a test that fails without the code of the branch, in a fix commit, and run `cstack publish --run <run name>` again. When the ticket adds no new behaviour, such as a refactoring or a change of documentation, record it instead with `cstack report submit no-new-behaviour --run <run name>`, with the reason on standard input. The summary and the pull request show this reason.

### Exit codes 4 and 5

Exit code `4` means that the forge client is missing. Exit code `5` means that a tool that `cstack publish` ran failed. It can be a push, a forge call, a git command that reads `HEAD` or updates the branch, a git command of a check, or a git command after the integration and end-to-end tests. It can also be a test file that could not run in a check, or test files that are not back after a check. After a push, it can also be a section of the checks in the pull request that could not be updated, or a waiting comment that could not be posted. Tell the user the problem. When the reason says that test files are not back, name the marker folder and those files.

When the reason says that a git command did not end within its time limit, cstack stopped that command. When every file is back, run `cstack publish --run <run name>` once more. When it stops again, tell the user which git command it was.

When the reason says that the section of the checks in the pull request is out of date, the push is done and the pull request is open. Run `cstack publish --run <run name>` once more. When it fails again, tell the user that the section is out of date.

When the reason says that git could not read `HEAD` after the push, the push is done and the pull request is open. Run `cstack publish --run <run name>` once more. When it fails again, tell the user the problem.

## Report the end of the run

When this session is an Orca worker, report the end with `worker_done`, whatever the ending. Say the outcome in one sentence, give the path of the retrospective, and say what the user still has to do. Otherwise, say the same in the conversation.
