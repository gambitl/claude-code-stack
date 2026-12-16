# Retrospective

This phase runs in the main conversation, not in the executor. The settings that `cstack next` printed above this guide apply. They win over any default here. You write down what this run learned, as evidence and nothing else. You never edit a skill, an agent prompt or the conventions file here. The `digest-retros` skill does that later, with the user's approval.

## Write the retrospective

Write `docs/retros/<YYYY-MM-DD>-<ticket id>.md` from `templates/retro.md`. Use five sources and no other. The first is the page of the run. The second is the run state, with its stops, its verdicts, its answers and the times of its phases. The third is the git log of the branch, where a fix commit after a review means the build missed something. The fourth is the saved report of the independent reviewer. The fifth is what you saw of the user in this conversation: a correction, a question that had to be asked twice, a recommendation the user rejected, or a place where the user needed an explanation.

The page, the run state and the report live in the run folder, which is `cstack/runs/<run name>/` inside the common git folder. The command `git rev-parse --git-common-dir` prints the common git folder. The page is `page/page.md` there, and the run state is `state.json`. The report of the independent reviewer is the newest file in `reports/` whose name ends with `-independent-review.json`. Open these files with the Read tool, because the hook refuses a shell command that names the run folder.

- Every heading stays. An empty heading reads "nothing this time". Never invent an item to fill one.
- Every item names a phase, a commit or a place on the page. Quote the page or a commit, never a person. Describe a correction without saying who made it.
- Every "Improve" item ends with one tag: `[skill]`, `[agent prompt]`, `[conventions file]`, `[ticket template]` or `[one-off]`.
- Write at most three "Protect" items, each a specific behaviour that visibly helped, with its evidence.
- Keep the prose under fifteen lines, in full sentences.

## Commit it

Commit the file on the current branch with a `docs` commit. If the run stopped before a branch existed, leave the file uncommitted and say so.

## The closing notice

`cstack` may print a "Digest due" notice. Keep it, and show it to the user as the very last thing of the run, after everything else. Do not run the digest in this session.

## Hand over

Run `cstack next --done retro --run <run name>`. When it says that `publish` comes next, start a fresh sub-agent of type `resolve-issue:executor`, as the `plan` guide says in "Hand off to the executor". The plan file now says "ready for review", so the executor runs only the `publish` phase. Handle its report as the `plan` guide says.
