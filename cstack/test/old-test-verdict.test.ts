import { describe, expect, it } from "vitest";
import type { TestCase } from "../src/junit-report.js";

async function load() {
  return await import("../src/publish/old-test-verdict.js");
}

const c = (name: string, outcome: TestCase["outcome"]): TestCase => ({ name, outcome });
const TARGET = "the version on the target branch";
const UNIT = "the version of unit 2 (commit abcdef1)";

const run = (file: string, version: string, failedTwice: string[], unstable: string[] = []) => ({ file, version, failedTwice, unstable });

describe("compareRuns", () => {
  it("a case that fails and then passes is unstable", async () => {
    const { compareRuns } = await load();
    const result = compareRuns([c("a", "failed"), c("b", "error"), c("ok", "passed")], [c("a", "passed"), c("b", "passed"), c("ok", "passed")]);
    expect(result.unstable).toEqual(["a", "b"]);
    expect(result.failedTwice).toEqual([]);
  });

  it("a case that fails and then fails again, ends with an error, is skipped or is missing has failed twice", async () => {
    const { compareRuns } = await load();
    const first = [c("f", "failed"), c("e", "failed"), c("s", "error"), c("m", "failed"), c("p", "passed"), c("fine", "failed")];
    const second = [c("f", "failed"), c("e", "error"), c("s", "skipped"), c("p", "failed"), c("fine", "passed")];
    const result = compareRuns(first, second);
    expect(result.failedTwice).toEqual(["f", "e", "s", "m"]);
    expect(result.unstable).toEqual(["fine"]);
  });
});

const SNAP = "test/__snapshots__/a.test.ts.snap";

describe("judgeFailures", () => {
  it("lists every case that failed twice as failing, and every case that passed the second run as unstable, whatever the plan says", async () => {
    const { judgeFailures } = await load();
    const verdict = judgeFailures([
      run("test/a.test.ts", TARGET, ["one", "two"], ["wobbly"]),
      { ...run("test/b.test.ts", UNIT, ["three"]), snapshot: SNAP },
    ]);
    expect(verdict.failing).toEqual([
      { file: "test/a.test.ts", case: "one", version: TARGET },
      { file: "test/a.test.ts", case: "two", version: TARGET },
      { file: "test/b.test.ts", case: "three", version: UNIT, snapshot: SNAP },
    ]);
    expect(verdict.unstable).toEqual([{ file: "test/a.test.ts", case: "wobbly", version: TARGET }]);
    expect("snapshot" in verdict.failing[0]).toBe(false);
  });
});

describe("pullRequestSection", () => {
  it("is empty when no case fails or is unstable, and lists each failing case as information and each unstable case otherwise", async () => {
    const { pullRequestSection } = await load();
    expect(pullRequestSection({ failing: [], unstable: [] })).toBe("");

    const head = "## Old tests run before the push\n\nBefore the push, `cstack publish` ran the old version of each test that this branch changed or deleted, on the final code.";
    const both = pullRequestSection({
      failing: [
        { file: "test/a.test.ts", case: "one", version: TARGET },
        { file: "test/a.test.ts", case: "prints the value", version: UNIT, snapshot: SNAP },
      ],
      unstable: [{ file: "test/c.test.ts", case: "wobbly", version: TARGET }],
    });
    expect(both).toBe(
      `${head}\n\nThese old cases fail on the new code. They report a change of behaviour, and they do not block the push:\n` +
        `- \`test/a.test.ts\`: "one", in ${TARGET}.\n` +
        `- \`test/a.test.ts\`: "prints the value", with its snapshot \`${SNAP}\` in ${UNIT}.\n\n` +
        `These cases failed once and then passed, so they look unstable:\n` +
        `- \`test/c.test.ts\`: "wobbly", in ${TARGET}.`,
    );

    const onlyUnstable = pullRequestSection({ failing: [], unstable: [{ file: "test/c.test.ts", case: "wobbly", version: TARGET }] });
    expect(onlyUnstable).toBe(`${head}\n\nThese cases failed once and then passed, so they look unstable:\n- \`test/c.test.ts\`: "wobbly", in ${TARGET}.`);
  });
});
