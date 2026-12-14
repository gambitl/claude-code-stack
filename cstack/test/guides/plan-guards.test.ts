import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readSteps } from "../../src/guide-steps.js";

const guide = () => readFileSync(new URL("../../guides/resolve-issue/plan.md", import.meta.url), "utf8");

/** The text of a section: from its heading to the next heading of the same level. */
function section(text: string, heading: string): string {
  const start = text.indexOf(`\n## ${heading}\n`);
  expect(start, `no section "${heading}"`).toBeGreaterThanOrEqual(0);
  const rest = text.slice(start + 1);
  const next = rest.slice(3).search(/\n## /);
  return next < 0 ? rest : rest.slice(0, next + 3);
}

/** The bullet of a section that starts with the given bold name. */
function bullet(text: string, name: string): string {
  const start = text.indexOf(`- **${name}.**`);
  expect(start, `no bullet "${name}"`).toBeGreaterThanOrEqual(0);
  const rest = text.slice(start);
  const next = rest.slice(2).search(/\n- \*\*/);
  return next < 0 ? rest : rest.slice(0, next + 2);
}

const CASES = [
  "Write one `Test` line for each new case of a unit, with the case named exactly as the test report names it.",
  "A case that the plan does not name is not checked on its own, so a new case that passes before its code exists goes unseen.",
  "For each negative criterion, add a `- Negative criterion <k>:` line to the unit whose test proves it, with the case that proves it.",
];

const FACTS = [
  "Every fact about the code or about production that the plan relies on goes under `## Facts`, on one line, with its source, as the template comment says.",
  "Nothing may follow the source.",
  "A fact that no file shows becomes a blocking question, and you ask it before the gate.",
  "A change to something that the ticket fixes goes under `## Changes to what the ticket fixes`, with its blocking question.",
];

const GATE =
  "Before you show the gate, run `cstack next --done plan` once. It checks the facts, the changes and the negative criteria of the plan. While the Status is not `approved`, it always refuses with \"Status is not `approved`.\", and that refusal is expected. Fix every other problem that it lists before you show the gate. Never set the Status to `approved` to make it pass.";

describe("plan guide: the three guards", () => {
  const units = () => section(guide(), "Implementation units");
  for (const sentence of CASES) {
    it(`Test cases bullet says: ${sentence.slice(0, 50)}`, () => {
      expect(bullet(units(), "Test cases")).toContain(sentence);
    });
  }
  it("the Test cases bullet gives the two endings of a line of Decisions and no longer asks the rule to name its unit", () => {
    const text = bullet(units(), "Test cases");
    expect(text).toContain(
      "End each line of `## Decisions` with `Built by Unit <n>: <the case>` when it says how the code behaves, and with `Not a behaviour rule.` otherwise.",
    );
    expect(text).not.toContain("Give each behaviour rule of `## Decisions` its own named case, and write in the rule which unit builds it.");
  });
  it("puts the Test cases bullet right after the Tests bullet", () => {
    const names = [...units().matchAll(/^- \*\*(.*?)\.\*\*/gm)].map((m) => m[1]);
    expect(names[names.indexOf("Tests") + 1]).toBe("Test cases");
  });
  for (const sentence of FACTS) {
    it(`Facts bullet says: ${sentence.slice(0, 50)}`, () => {
      expect(bullet(units(), "Facts")).toContain(sentence);
    });
  }
  it("puts the Facts bullet right after the Test cases bullet", () => {
    const names = [...units().matchAll(/^- \*\*(.*?)\.\*\*/gm)].map((m) => m[1]);
    expect(names[names.indexOf("Test cases") + 1]).toBe("Facts");
  });
  it("the gate paragraph comes right before the path of the plan file", () => {
    const gate = section(guide(), "The approval gate");
    const i = gate.indexOf(GATE);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(gate.slice(i + GATE.length).startsWith("\n\nTell the user the path of the plan file")).toBe(true);
  });
  it("the block lists the steps in the new order", () => {
    const result = readSteps(guide(), "plan.md");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const names = result.steps.map((s) =>
      s.kind === "command" ? `command: ${s.command}` : s.kind === "action" ? `action: ${s.action}` : `helper: ${s.helper}`,
    );
    expect(names).toEqual([
      "action: write-architecture",
      "helper: resolve-issue:cto-review",
      "action: write-decisions",
      "action: write-facts",
      "action: write-implementation-units",
      "action: write-documentation-duties",
      "command: cstack next --done plan",
      "action: approval-gate",
      "command: cstack next --done plan",
      "helper: resolve-issue:executor",
    ]);
  });
});

const EXISTING =
  "- **Existing tests.** When a unit changes a behaviour that an existing test checks, the plan declares each case of that test that changes on purpose. Write one `- Changes test:` line for each such case in that unit, with its reason, as the template comment says. Name the case as the test report names it on the target branch, before the change. When the unit deletes or rewrites a whole test file, name the file without a case. When a unit renames or removes something that an existing test file imports, the old version of that file can no longer load, so declare that file without a case. When a unit updates a snapshot on purpose, such as `test/__snapshots__/a.test.ts.snap`, it changes the cases of the test file that owns it, here `test/a.test.ts`. Declare those cases too, and put that test file on the `Files` line of the unit. Only the declarations of the approved plan count, so write them all before the gate.";

const SHOW =
  "Show every `- Changes test:` line of the plan to the user, with its unit, its test and its reason. These are the existing tests that the plan changes on purpose, and the user approves them with the plan. When the plan has none, say so in one sentence.";

describe("plan guide: the declared changes of existing tests", () => {
  const units = () => section(guide(), "Implementation units");
  it("puts the Existing tests bullet right after the Facts bullet", () => {
    const names = [...units().matchAll(/^- \*\*(.*?)\.\*\*/gm)].map((m) => m[1]);
    expect(names.indexOf("Facts")).toBeGreaterThanOrEqual(0);
    expect(names[names.indexOf("Facts") + 1]).toBe("Existing tests");
    expect(names[names.indexOf("Existing tests") + 1]).toBe("Settings");
  });
  it("the Existing tests bullet asks for a Changes test line with the case name of the target branch", () => {
    expect(bullet(units(), "Existing tests").trimEnd()).toBe(EXISTING);
  });
  it("the Existing tests bullet asks to declare the cases of the test file that owns an updated snapshot", () => {
    expect(bullet(units(), "Existing tests")).toContain(
      "When a unit updates a snapshot on purpose, such as `test/__snapshots__/a.test.ts.snap`, it changes the cases of the test file that owns it, here `test/a.test.ts`. Declare those cases too, and put that test file on the `Files` line of the unit. Only the declarations of the approved plan count, so write them all before the gate.",
    );
  });
  it("the gate shows every declared change of an existing test", () => {
    const gate = section(guide(), "The approval gate");
    const path = gate.indexOf("Tell the user the path of the plan file");
    expect(path).toBeGreaterThanOrEqual(0);
    const paragraphEnd = gate.indexOf("\n\n", path);
    expect(gate.slice(paragraphEnd + 2).startsWith(SHOW + "\n\n")).toBe(true);
    expect(gate).toContain("Before you show the gate, run");
  });
});

describe("plan guide: the lines of the check of the old tests", () => {
  it("the published bullet asks to show the user the lines of the check of the old tests", () => {
    const published = bullet(guide(), "published");
    expect(published).toContain(
      "Mention every extra push and its reason. Show the user the lines about the check of the old tests that the report holds, as they are, in a code block.",
    );
  });
  it("the paragraph about worker_done asks for the first line of the check of the old tests in its body", () => {
    const part = section(guide(), "The report of the publish phase");
    const start = part.indexOf("When this session is an Orca worker, the run of this skill ends with the **published** report.");
    expect(start).toBeGreaterThanOrEqual(0);
    const paragraph = part.slice(start).split("\n\n")[0];
    expect(paragraph).toContain(
      "Put the pull request link and the state of its checks in its body. Also put in its body the first line about the check of the old tests, which starts with `publish: old tests:`.",
    );
  });
});

describe("plan guide: no unit command", () => {
  const units = () => section(guide(), "Implementation units");
  it("names no cstack unit command, and runs the units in the order of their numbers", () => {
    expect(guide()).not.toMatch(/cstack unit (order|break|red|green|commit)/);
    expect(bullet(units(), "Order")).toContain("Units run one after the other, in the order of their numbers.");
    expect(bullet(units(), "Files")).toContain("Units may share a file, because they run one after the other.");
  });
  it("ends the Settings bullet with the warning that cstack publish needs a per-case report for the old tests", () => {
    expect(bullet(units(), "Settings").trimEnd().endsWith(
      "When a unit changes or deletes an existing test file and the settings declare no per-case report, tell the user before the gate, because `cstack publish` then exits with `3`.",
    )).toBe(true);
  });
  it("asks in the published bullet to show the lines of the check of the new tests", () => {
    expect(bullet(guide(), "published").trimEnd().endsWith(
      "Show the lines about the check of the new tests in the same code block. They start with `publish: new test`.",
    )).toBe(true);
  });
});
