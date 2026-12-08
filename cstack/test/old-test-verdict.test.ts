import { describe, expect, it } from "vitest";
import type { TestCase } from "../src/junit-report.js";

async function load() {
  return await import("../src/publish/old-test-verdict.js");
}

const c = (name: string, outcome: TestCase["outcome"]): TestCase => ({ name, outcome });
const TARGET = "the version on the target branch";
const UNIT = "the version of unit 2 (commit abcdef1)";

const plan = (declarations: { file: string; case?: string; reason: string }[] = [], questions: { text: string; answer: string }[] = []) => ({
  units: [{ number: 3, changesTests: declarations.map((d, i) => ({ line: i + 1, ...d })) }],
  blockingQuestions: questions.map((q, i) => ({ number: i + 1, title: "q", line: i + 1, for: "", open: false, ...q })),
}) as never;

const approved = (declarations: { unit: number; file: string; case?: string; reason: string }[]) =>
  ({ approved: true as const, commit: "c0ffee", declarations });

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

describe("judgeFailures", () => {
  it("an approved declaration of a whole file covers every case of that file in the version on the target branch", async () => {
    const { judgeFailures } = await load();
    const verdict = judgeFailures(
      [run("test/a.test.ts", TARGET, ["one", "two"]), run("test/b.test.ts", TARGET, ["three"])],
      plan(),
      approved([{ unit: 3, file: "test/a.test.ts", reason: "The output changes." }]),
    );
    expect(verdict.declared).toEqual([{ file: "test/a.test.ts", version: TARGET, reason: "The output changes." }]);
    expect(verdict.blocking.map((b: { file: string; case: string }) => [b.file, b.case])).toEqual([["test/b.test.ts", "three"]]);
  });

  it("an approved declaration of a case covers only the case with exactly that name", async () => {
    const { judgeFailures } = await load();
    const verdict = judgeFailures(
      [run("test/a.test.ts", TARGET, ["one", "one more"])],
      plan(),
      approved([{ unit: 3, file: "test/a.test.ts", case: "one", reason: "Changes." }]),
    );
    expect(verdict.declared).toEqual([{ file: "test/a.test.ts", case: "one", version: TARGET, reason: "Changes." }]);
    expect(verdict.blocking).toEqual([{ file: "test/a.test.ts", case: "one more", version: TARGET, kind: "undeclared" }]);
  });

  it("an approved declaration never covers a version from a unit commit", async () => {
    const { judgeFailures } = await load();
    const verdict = judgeFailures(
      [run("test/a.test.ts", UNIT, ["one"]), run("test/a.test.ts", TARGET, ["one"])],
      plan(),
      approved([{ unit: 3, file: "test/a.test.ts", reason: "Changes." }]),
    );
    expect(verdict.declared.map((d: { version: string }) => d.version)).toEqual([TARGET]);
    expect(verdict.blocking).toEqual([{ file: "test/a.test.ts", case: "one", version: UNIT, kind: "undeclared" }]);
  });

  it("a declaration added after the approval blocks unless a blocking question holds its words and an answer that starts with Yes", async () => {
    const { judgeFailures, caseWords } = await load();
    const late = [{ file: "test/a.test.ts", case: "one", reason: "Late." }];
    const words = caseWords("test/a.test.ts", "one");
    const none = approved([]);
    const runs = [run("test/a.test.ts", TARGET, ["one"])];
    const blocked = (questions: { text: string; answer: string }[]) => judgeFailures(runs, plan(late, questions), none);

    expect(blocked([]).blocking).toEqual([{ file: "test/a.test.ts", case: "one", version: TARGET, kind: "late" }]);
    expect(blocked([{ text: `Is it fine that ${words} changes?`, answer: "No, fix it." }]).blocking).toHaveLength(1);
    expect(blocked([{ text: `Is it fine that ${words} changes?`, answer: "Yesterday we said so." }]).blocking).toHaveLength(1);
    expect(blocked([{ text: "Is it fine that something else changes?", answer: "Yes" }]).blocking).toHaveLength(1);

    const accepted = blocked([{ text: "Other.", answer: "No" }, { text: `Is it fine that ${words} changes?`, answer: "Yes, it is on purpose." }]);
    expect(accepted.blocking).toEqual([]);
    expect(accepted.declared).toEqual([{ file: "test/a.test.ts", case: "one", version: TARGET, reason: "Late.", question: 2 }]);

    const unitVersion = judgeFailures([run("test/a.test.ts", UNIT, ["one"])], plan(late, [{ text: words, answer: "Yes" }]), none);
    expect(unitVersion.blocking).toEqual([]);
    expect(unitVersion.declared[0].question).toBe(1);
  });

  it("a plan that was never approved blocks every failing case", async () => {
    const { judgeFailures } = await load();
    const declared = [{ file: "test/a.test.ts", reason: "Changes." }];
    const verdict = judgeFailures(
      [run("test/a.test.ts", TARGET, ["one"], ["wobbly"])],
      plan(declared, [{ text: "`test/a.test.ts`: \"one\"", answer: "Yes" }]),
      { approved: false },
    );
    expect(verdict.blocking).toEqual([{ file: "test/a.test.ts", case: "one", version: TARGET, kind: "unapproved" }]);
    expect(verdict.declared).toEqual([]);
    expect(verdict.unstable).toEqual([{ file: "test/a.test.ts", case: "wobbly", version: TARGET }]);
  });
});

describe("pullRequestSection", () => {
  it("is empty when no case is declared or unstable, and lists each declared case with its reason and each unstable case otherwise", async () => {
    const { pullRequestSection } = await load();
    expect(pullRequestSection({ blocking: [{ file: "x", case: "y", version: TARGET, kind: "undeclared" }], declared: [], unstable: [] })).toBe("");

    const head = "## Old tests run before the push\n\nBefore the push, `cstack publish` ran the old version of each test that this branch changed or deleted, on the final code.";
    const declared = [
      { file: "test/a.test.ts", version: TARGET, reason: "The output changes." },
      { file: "test/b.test.ts", case: "one", version: UNIT, reason: "Late.", question: 2 },
    ];
    const both = pullRequestSection({ blocking: [], declared, unstable: [{ file: "test/c.test.ts", case: "wobbly", version: TARGET }] });
    expect(both).toBe(
      `${head}\n\nThese cases change on purpose, as the plan declares:\n` +
        `- \`test/a.test.ts\`, in ${TARGET}: The output changes.\n` +
        `- \`test/b.test.ts\`: "one", in ${UNIT}: Late. The user accepted it in blocking question 2.\n\n` +
        `These cases failed once and then passed, so they look unstable:\n` +
        `- \`test/c.test.ts\`: "wobbly", in ${TARGET}.`,
    );

    const onlyUnstable = pullRequestSection({ blocking: [], declared: [], unstable: [{ file: "test/c.test.ts", case: "wobbly", version: TARGET }] });
    expect(onlyUnstable).toBe(`${head}\n\nThese cases failed once and then passed, so they look unstable:\n- \`test/c.test.ts\`: "wobbly", in ${TARGET}.`);
  });
});

describe("refusalText", () => {
  it("names each blocking case with its file, its case, its version and the ending of its kind", async () => {
    const { refusalText } = await load();
    const text = refusalText({
      blocking: [
        { file: "test/a.test.ts", case: "one", version: TARGET, kind: "undeclared" },
        { file: "test/b.test.ts", case: "two", version: UNIT, kind: "late" },
        { file: "test/c.test.ts", case: "three", version: TARGET, kind: "unapproved" },
      ],
      declared: [],
      unstable: [],
    });
    expect(text).toBe(
      "cstack publish: nothing was pushed, because 3 old test case(s) fail on the new code:\n" +
        `- \`test/a.test.ts\`: "one", in ${TARGET}. The approved plan does not declare it.\n` +
        `- \`test/b.test.ts\`: "two", in ${UNIT}. The plan declares it only after its approval, so this is a blocking question for the user.\n` +
        `- \`test/c.test.ts\`: "three", in ${TARGET}. No commit of the plan file holds a time in \`Approved at\`, so no declaration counts.\n` +
        "If the change of behaviour is on purpose, add a `- Changes test:` line to its unit and a blocking question for the user that holds the words of the case, as the publish guide says. The case counts only when the answer starts with \"Yes\". Otherwise change the code or the test until the old test passes.\n",
    );
  });
});

const SNAP = "test/__snapshots__/a.test.ts.snap";

describe("judgeFailures", () => {
  it("keeps the snapshot of a run on its blocking, declared and unstable cases", async () => {
    const { judgeFailures } = await load();
    const withSnap = { ...run("test/a.test.ts", TARGET, ["one"], ["wobbly"]), snapshot: SNAP };
    const blocked = judgeFailures([withSnap], plan(), { approved: false });
    expect(blocked.blocking[0]).toMatchObject({ case: "one", snapshot: SNAP });
    expect(blocked.unstable[0]).toMatchObject({ case: "wobbly", snapshot: SNAP });
    const declared = judgeFailures([withSnap], plan(), approved([{ unit: 3, file: "test/a.test.ts", case: "one", reason: "on purpose" }]));
    expect(declared.declared[0]).toMatchObject({ case: "one", snapshot: SNAP });
    const plain = judgeFailures([run("test/a.test.ts", TARGET, ["one"], ["wobbly"])], plan(), { approved: false });
    expect("snapshot" in plain.blocking[0]).toBe(false);
    expect("snapshot" in plain.unstable[0]).toBe(false);
  });
});

describe("refusalText", () => {
  it("names the snapshot of a blocking case that ran because its snapshot changed", async () => {
    const { refusalText } = await load();
    const text = refusalText({
      blocking: [
        { file: "test/a.test.ts", case: "prints the value", version: TARGET, kind: "undeclared", snapshot: SNAP },
        { file: "test/b.test.ts", case: "plain", version: TARGET, kind: "undeclared" },
      ],
      declared: [],
      unstable: [],
    });
    expect(text).toContain(`- \`test/a.test.ts\`: "prints the value", with its snapshot \`${SNAP}\` in ${TARGET}. The approved plan does not declare it.`);
    expect(text).toContain(`- \`test/b.test.ts\`: "plain", in ${TARGET}. The approved plan does not declare it.`);
  });
});

describe("pullRequestSection", () => {
  it("names the snapshot of a declared case and of an unstable case that ran because their snapshot changed", async () => {
    const { pullRequestSection } = await load();
    const text = pullRequestSection({
      blocking: [],
      declared: [
        { file: "test/a.test.ts", case: "one", version: TARGET, reason: "on purpose", snapshot: SNAP },
        { file: "test/a.test.ts", version: UNIT, reason: "whole file", snapshot: SNAP },
      ],
      unstable: [{ file: "test/a.test.ts", case: "wobbly", version: TARGET, snapshot: SNAP }],
    });
    expect(text).toContain(`: "one", with its snapshot \`${SNAP}\` in ${TARGET}: on purpose`);
    expect(text).toContain(`- \`test/a.test.ts\`, with its snapshot \`${SNAP}\` in ${UNIT}: whole file`);
    expect(text).toContain(`: "wobbly", with its snapshot \`${SNAP}\` in ${TARGET}.`);
  });
});
