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

const FACTS = [
  "Every fact about the code or about production that the plan relies on goes under `## Facts`, on one line, with its source, as the template comment says.",
  "Nothing may follow the source.",
  "A fact that no file shows becomes a blocking question, and you ask it before the gate.",
  "A change to something that the ticket fixes goes under `## Changes to what the ticket fixes`, with its blocking question.",
];

const GATE =
  "Before you show the gate, run `cstack next --done plan` once. It checks the facts and the changes of the plan. While the Status is not `approved`, it always refuses with \"Status is not `approved`.\", and that refusal is expected. Fix every other problem that it lists before you show the gate. Never set the Status to `approved` to make it pass.";

describe("plan guide: the three guards", () => {
  const units = () => section(guide(), "Implementation units");
  for (const sentence of FACTS) {
    it(`Facts bullet says: ${sentence.slice(0, 50)}`, () => {
      expect(bullet(units(), "Facts")).toContain(sentence);
    });
  }
  it("puts the Facts bullet right after the Tests bullet", () => {
    const names = [...units().matchAll(/^- \*\*(.*?)\.\*\*/gm)].map((m) => m[1]);
    expect(names[names.indexOf("Tests") + 1]).toBe("Facts");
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

describe("plan guide: version 4 of the plan", () => {
  it("the gate asks no question about changed tests, and still puts the approval question last", () => {
    const gate = section(guide(), "The approval gate");
    expect(gate).toContain("Put the approval question last, with the option that approves first.");
    expect(gate).not.toContain("Changes test");
    expect(gate).not.toContain("declared change");
  });
  it("asks for no line that declares the files or the tests of a unit, and still lets units share a file", () => {
    const units = section(guide(), "Implementation units");
    expect(units).toContain("Units may share a file, because they run one after the other.");
    for (const text of ["`Files` line", "`Test` line", "`No test`", "`- Changes test:`", "Negative criterion", "Built by Unit"]) {
      expect(units).not.toContain(text);
    }
  });
});
