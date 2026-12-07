# ADR-PVL-C: Which old tests the publish step runs

Status: accepted, 2026-12-07.
Ticket: https://github.com/gambitl/claude-code-stack/issues/144

## Context

A unit or a review fix can weaken a test without anyone noticing. Review fixes are ordinary commits outside the units, so no other check sees them. Before `cstack publish` pushes, it now runs the old version of each test that the branch changed, on the final code. This record explains which versions run, when a failing case is allowed, and what the choices cost.

## Options for the versions

1. Run the whole suite again. This is simple, but a large repository can need twenty minutes, and the epic caps the extra cost.
2. Run only the test files that the branch changed or deleted, in their version from the target branch. This misses a test that a unit wrote and that a later commit weakened, because such a test never exists on the target branch.
3. Run the files of option 2, and also the version of each unit test from the newest unit commit that touched it.

## Decision for the versions

We use option 3. The first group holds every test file that exists on the target branch and that the branch changed or deleted, in its version from the merge base. The second group holds every test file that a unit commit changed, in its version from the newest unit commit that touched it. A unit file is in the group only when a commit that is not a merge changed it afterwards. A difference that only a merge of the target branch brought never runs the unit version. A file can be in both groups, and then it runs twice, once for each version.

## Which declarations count

A declaration of a changed test counts only when it was in the approved plan. The approved plan is the first commit of the plan file whose `Approved at` holds a time. An agent can write a `- Changes test:` line later, so a late line alone never lets a failing case through.

A late declaration can still count, with a human step. The run adds a blocking question that holds the words of the case, and the user answers. The case counts only when the answer starts with "Yes". The approved declarations cover only the version from the target branch, because a test that a unit wrote never exists there.

A case that fails, and then passes in a second run of the same file, is unstable. It does not block, and the pull request body lists it.

## Two ways to run several test runs

While the old versions are in place, there are two ways to run the files.

1. Put back all the old versions of one group together, run one file, take the patch off, and repeat for each file and each rerun. This keeps the shared round trip of #141 unchanged. It checks the files one at a time, so a test runs with its old helpers.
2. Put back all the old versions once and run every file before taking the patch off. This is faster when many files are checked. It needs a new loop in the shared round trip.

We use the first way. The second way becomes the better one when a run often checks more than about ten old test files, or when a commit during the check becomes a real risk. The check reads `HEAD` before and after, and refuses with exit code 1 when it moved.

## Consequences

- When the settings have no per-case report, a branch that changes an old test is refused with exit code 3.
- When the files are not back after the check, the push stops with exit code 5 and the marker stays.
- A declaration written between the approval and the first commit of the plan file counts as approved.
- The answer "Yes" is free text, so `cstack` cannot tie it to the user.
- Only the newest unit version of a test runs.
- A unit version that a review fix changed after a merge can still block and ask the user.
