import { describe, expect, it } from "vitest";
import type { NewTestsRecord, OldTestsRecord } from "../src/run-state.js";

async function load() {
  return await import("../src/publish/section.js");
}

const COMMIT = "abcdef1234567890";

function newRecord(extra: Partial<NewTestsRecord>): NewTestsRecord {
  return { time: "2026-01-01T00:00:00.000Z", commit: COMMIT, result: "proved", runs: [], ...extra };
}

function oldRecord(extra: Partial<OldTestsRecord>): OldTestsRecord {
  return { time: "2026-01-01T00:00:00.000Z", commit: COMMIT, result: "nothing to check", runs: [], declared: [], ...extra };
}

describe("checksSection", () => {
  it("writes the section between its two markers, with the part of the new tests and the part of the old tests", async () => {
    const { checksSection, SECTION_START, SECTION_END } = await load();
    const text = checksSection(
      newRecord({
        runs: [
          { file: "test/a.test.ts", changed: true, assertion: ["a > one"], error: ["a > two"], passing: ["a > three"], otherPassing: 4 },
        ],
      }),
      oldRecord({
        result: "failed",
        runs: [{ file: "test/old.test.ts", version: "HEAD", cases: 2, rerun: true, failedTwice: ["old > x"], unstable: ["old > y"] }],
      }),
    );
    const lines = text.split("\n");
    expect(lines[0]).toBe(SECTION_START);
    expect(lines[lines.length - 1]).toBe(SECTION_END);
    expect(lines.slice(1, 6)).toEqual([
      "## Checks at the push",
      "",
      "Before the push, `cstack publish` ran two checks on commit abcdef1.",
      "",
      "### New and changed tests on the old code",
    ]);
    expect(text).toContain("### Old tests on the new code");
    expect(text).toContain("These cases fail on the old code on an assertion, so they prove the change:\n- `test/a.test.ts`: `\"a > one\"`.");
    expect(text).toContain("These cases fail on the old code with an error, for example because the code they need does not exist yet:\n- `test/a.test.ts`: `\"a > two\"`.");
    expect(text).toContain("These new or changed cases pass on the old code, so they prove no change:\n- `test/a.test.ts`: `\"a > three\"`.\n- `test/a.test.ts`: 4 other cases of this changed file.");
    expect(text).toContain("These old cases fail on the new code. They report a change of behaviour, and they do not block the push:\n- `test/old.test.ts`: `\"old > x\"`, in HEAD.");
    expect(text).toContain("These cases failed once and then passed, so they look unstable:\n- `test/old.test.ts`: `\"old > y\"`, in HEAD.");
  });

  it("writes each case name in a code span, so that a name cannot ping a user, link an issue or open a comment", async () => {
    const { checksSection } = await load();
    const evil = "@types/node #12 <!-- ``tick`` --> > x";
    const text = checksSection(
      newRecord({ runs: [{ file: "test/`odd`.test.ts", changed: false, assertion: [evil], error: [], passing: [], otherPassing: 0 }] }),
      oldRecord({ result: "failed", runs: [{ file: "test/old.test.ts", version: "HEAD", snapshot: "s/@a.snap", cases: 1, rerun: true, failedTwice: [evil], unstable: [] }] }),
    );
    const span = '```"@types/node #12 <!-- ``tick`` --> > x"```';
    expect(text).toContain("- ``test/`odd`.test.ts``: " + span + ".");
    expect(text).toContain(`- \`test/old.test.ts\`: ${span}, with its snapshot \`s/@a.snap\` in HEAD.`);
    expect(text).not.toContain(`: "@types`);
  });

  it("gives the reason of the line No new behaviour, and says when the line was added after the approval of the plan", async () => {
    const { checksSection } = await load();
    const early = checksSection(newRecord({ result: "no new behaviour", reason: "a rename" }), oldRecord({}));
    expect(early).toContain("This check did not run, because the plan says that this ticket adds no new behaviour: a rename");
    expect(early).not.toContain("was added after the approval of the plan");
    expect(early).toContain("No old test changed, so there was nothing to check.");
    const late = checksSection(newRecord({ result: "no new behaviour", reason: "a rename", late: true }), oldRecord({ result: "passed" }));
    expect(late).toContain("The line `No new behaviour:` was added after the approval of the plan.");
    expect(late).toContain("The old version of each test that this branch changed or deleted ran on the final code, and no case fails.");
  });

  it("says that the new tests did not run when the settings have no testCommands", async () => {
    const { checksSection } = await load();
    const text = checksSection(newRecord({ result: "not run" }), oldRecord({}));
    expect(text).toContain("This check did not run, because `.cstack/settings.json` has no `testCommands`.");
    expect(text).toContain("### Old tests on the new code");
  });
});

describe("withSection", () => {
  it("replaces only the text between the two markers and keeps the rest of the body", async () => {
    const { withSection, SECTION_START, SECTION_END } = await load();
    const body = `Intro\n\n${SECTION_START}\nold text\n${SECTION_END}\n\nOutro\n`;
    const section = `${SECTION_START}\nnew text\n${SECTION_END}`;
    expect(withSection(body, section)).toBe(`Intro\n\n${section}\n\nOutro\n`);
  });

  it("adds the section at the end of a body that has no markers", async () => {
    const { withSection, SECTION_START, SECTION_END } = await load();
    const section = `${SECTION_START}\nnew text\n${SECTION_END}`;
    expect(withSection("Intro\n\n\n", section)).toBe(`Intro\n\n${section}`);
    expect(withSection(`${SECTION_END}\n${SECTION_START}`, section)).toBe(`${SECTION_END}\n${SECTION_START}\n\n${section}`);
  });
});
