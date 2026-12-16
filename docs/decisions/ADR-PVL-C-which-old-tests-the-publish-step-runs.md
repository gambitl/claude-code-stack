# ADR-PVL-C: Which old tests the publish step runs

Status: accepted, 2026-12-07. [ADR-PTP-A](ADR-PTP-A-what-proves-a-ticket-at-the-push.md) changed it in part on 2026-12-14. Since then, the check of the old tests runs at every push together with the check of the new tests, and a failing old case only informs and never blocks the push. Version 4 of the plan format removed the unit lines that this record describes, see [ADR-PTP-B](ADR-PTP-B-plan-format-version-4.md). On 2026-12-16, ticket #259 removed the second group of that check, which ran the version of a unit commit, together with the units. The independent reviewer now checks a test that the branch wrote and then weakened.
Ticket: https://github.com/gambitl/claude-code-stack/issues/144, and https://github.com/gambitl/claude-code-stack/issues/186 for the rule about snapshots

## Context

A unit or a review fix can weaken a test without anyone noticing. Review fixes are ordinary commits outside the units, so no other check sees them. Before `cstack publish` pushes, it now runs the old version of each test that the branch changed, on the final code. This record explains which versions run, when a failing case is allowed, and what the choices cost.

## Options for the versions

1. Run the whole suite again. This is simple, but a large repository can need twenty minutes, and the epic caps the extra cost.
2. Run only the test files that the branch changed or deleted, in their version from the target branch. This misses a test that a unit wrote and that a later commit weakened, because such a test never exists on the target branch.
3. Run the files of option 2, and also the version of each unit test from the newest unit commit that touched it.

## Decision for the versions

We use option 3. The first group holds every test file that exists on the target branch and that the branch changed or deleted, in its version from the merge base. The second group holds every test file that a unit commit changed, in its version from the newest unit commit that touched it. A unit file is in the group only when a commit that is not a merge changed it afterwards. A difference that only a merge of the target branch brought never runs the unit version. A file can be in both groups, and then it runs twice, once for each version.

## Decision for snapshots

A snapshot is a file that holds the expected output of a test. Vitest and Jest keep the snapshots of `foo.test.ts` in `__snapshots__/foo.test.ts.snap`, next to the test file. A snapshot file holds no test case, so a run of the snapshot file alone gives no case and never blocks. A branch could then hide a change of behaviour by rewriting a snapshot, for example with `vitest -u`.

So the listing marks each changed snapshot with the test file that owns it. The owner is `<folder>/<name>` for `<folder>/__snapshots__/<name>.snap`, and `<name>` for a snapshot at the root of the repository. The owner counts only when it exists at `HEAD` and is a test file. The check then runs the owner in place of the snapshot, with the old snapshot back. When the owner is already in the same group, it runs once. A declaration of a case of the owner counts as for any other old test.

Every run whose group puts back the old snapshot of its test file gets the variable `CI` set to `true`. This covers a test file that runs because its snapshot changed, and a test file that changed together with its snapshot. Without `CI`, vitest writes a missing entry into the old snapshot, and the files would not be back after the check. With `CI=true`, a missing entry is a failing case that the user sees. We chose `CI` over `UPDATE_SNAPSHOT=none` because vitest and Jest both read `CI`, while only vitest reads `UPDATE_SNAPSHOT`. The check passes `CI` to the test process only, and never changes the environment of `cstack`.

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
- A fixture that changed without its test file still escapes the check, because no convention ties a fixture to the test that reads it.
- A snapshot that a project keeps at a path of its own choice has no owner, so it runs on its own and gives no case.
- A test file and its snapshot can come from two different unit commits in the second group. A case of the owner can then fail on a missing entry, and `CI=true` makes that a failing case.
- A machine that sets `UPDATE_SNAPSHOT` can still make vitest write. The files are then not back, and the push stops with exit code 5.
- `CI=true` also changes a test that skips a case in a CI environment.
- An obsolete entry of the old snapshot, which no case uses, fails as a case named after the test file.
