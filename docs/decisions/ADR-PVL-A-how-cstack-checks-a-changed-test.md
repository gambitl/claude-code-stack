# ADR-PVL-A: How cstack checks a changed test

Status: replaced by [ADR-PTP-A](ADR-PTP-A-what-proves-a-ticket-at-the-push.md) on 2026-12-14. It was accepted on 2026-12-07.
Ticket: https://github.com/gambitl/claude-code-stack/issues/143

## Context

Each unit of a run follows test-driven development. The implementer writes the test first, and `cstack unit red` runs it while the code does not exist yet. The test must fail. Then the implementer writes the code, and `cstack unit green` runs the same test again. It must pass.

This proof holds only when the test is the same at both steps. The implementer can edit the test between the two steps, and coding agents are known to change tests until the code passes them. This record explains how `cstack unit green` checks such a change, and what the choice costs.

## Options

1. Freeze the test. Once the red step has run, the test file cannot change. This is simple, but it blocks an honest change. The red step cannot run again once the code exists, so a mistake in the test could never be fixed.
2. Keep today's warning. `cstack unit green` prints a warning when the test file differs from its fingerprint at the red step. It saves the passing run anyway. Nobody is forced to read the warning, and a test that got weaker still goes through.
3. Check the change with two extra runs. `cstack` removes the code for a moment and runs the changed test, which must fail. Then it puts back the original test for a moment and runs it with the code, which must pass.

## Decision

We use option 3. `cstack unit red` keeps a copy of the test file next to its record. When the test file has the same fingerprint at the green step, nothing changes and no extra run happens. When the fingerprint differs, green makes the two extra runs, and it refuses when either one gives the wrong result.

The first extra run puts every code file of the unit back to its content at the red step, and removes the files that the unit created. Each case that the unit names must fail. A named case that passes, was renamed or did not run is refused. The second extra run puts back the copy of the test and runs it with the code. It must pass. When it fails, the test seems to have been changed to fit the code. The implementer then reports the unit as stuck, with the reason.

Both runs use the shared round trip that applies a patch for a moment, runs the tests and puts every file back. When a file is not back, green stops with exit code 6, the same exit code as `cstack unit break`, and the marker stays. The two extra runs and the main run share one time limit. When both extra runs succeed, `green.json` records the change with both fingerprints and the result of each run, and `cstack audit` prints a line about it.

## The decision of 2026-11-19 that the extra runs replace

On 2026-11-19, in the plans of two earlier tickets, the maintainer kept a warning instead of a refusal. A refusal would block an honest fix of a test, because the red step cannot run again once the code exists. The two extra runs remove that reason, because `cstack` can now take the code away by itself. A test that got stricter goes through. A test that got weaker is refused. So the refusal replaces the warning, and today's warning is deleted.

## Answers of 2026-12-07

- The time limit of `cstack unit green` covers the whole command. The extra runs and the main run share it, and each run gets only the time that is left.
- When the test changed and the failing run has no copy of the test, green refuses and asks to start the unit again from `cstack unit red`. It saves nothing. It does the same when the copy does not have the saved fingerprint, or when git cannot read the saved commit.
- A named case that did not run in the first extra run has its own message. The changed test renamed the case, or the test file cannot load without the code. In the second case, the code must be imported inside each case, as before the failing run.

## How the check works

The diagram shows the life of one unit with this check.

```mermaid
flowchart TD
    A["1. The implementer writes the test."] --> B["2. cstack unit red runs the test.<br/>The code does not exist yet, so the test must fail.<br/>cstack keeps a copy of the test."]
    B --> C["3. The implementer writes the code.<br/>It may also change the test now."]
    C --> D{"4. cstack unit green compares<br/>the test with its copy."}
    D -- "The test did not change" --> H
    D -- "The test changed" --> E["First extra run: cstack removes the code for a moment<br/>and runs the changed test. It must fail."]
    E -- "It passes" --> X1["Refused: the changed test<br/>no longer checks the code."]
    E -- "It fails, as it should" --> F["Second extra run: cstack puts back the original test<br/>for a moment and runs it with the code. It must pass."]
    F -- "It fails" --> X2["Refused: the test was changed to fit the code.<br/>The unit is stuck. The escalation implementer takes over,<br/>then a question goes to the user."]
    F -- "It passes, as it should" --> H["5. cstack runs the changed test with the code.<br/>It must pass."]
    H --> I["6. cstack unit commit checks that no file changed<br/>since step 5, as #134 does, then commits."]
```

After each extra run, `cstack` puts every file back and compares the fingerprints. When a file is not back, `cstack` stops and calls the user. The diagram leaves this step out to stay readable.

| What the implementer did to the test | The changed test, run without the code | The original test, run with the code | What cstack does |
|---|---|---|---|
| Nothing | not run | not run | Green runs as today. |
| It made the test stricter, as in the run of #99 | fails, as it should | passes, as it should | Green accepts, and the audit shows the change. |
| It removed a check that the code does not satisfy | fails, as it should | fails | Green refuses. |
| It emptied the test until it checks nothing | passes | does not matter | Green refuses. |
| It fixed a mistake in the original test | fails, as it should | fails | Green refuses. The unit is stuck, the escalation implementer takes over, then a question goes to the user. |
| It changed a file after the green step | not run | not run | `cstack unit commit` refuses, and the implementer runs green again. |

## Consequences

- A refused honest fix of the original test goes through the escalation implementer and then the user. It costs a human step, but it is rare.
- A changed test costs two extra test runs. An unchanged test costs none.
- Only the test file of the unit is compared. Fixtures that the test reads are not checked here. The publish step runs the old version of every changed test file before the push.
- A leftover marker blocks `cstack unit red`, `unit green`, `unit break`, `unit commit` and `publish` until the files are back.
