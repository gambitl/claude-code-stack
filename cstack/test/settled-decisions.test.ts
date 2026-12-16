import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const SKILL = new URL("../skills/resolve-issue/", import.meta.url);
const ROOT = new URL("../../", import.meta.url);
const text = readFileSync(new URL("settled-decisions.md", SKILL), "utf8");

/** The text of a level-2 section: from its heading to the next line that starts with `## `. */
function section(heading: string): string[] {
  const lines = text.split("\n");
  const start = lines.indexOf(`## ${heading}`);
  expect(start, `no section "${heading}"`).toBeGreaterThanOrEqual(0);
  const end = lines.findIndex((l, i) => i > start && l.startsWith("## "));
  return lines.slice(start + 1, end < 0 ? undefined : end);
}

const decisions = () => section("Settled decisions").filter((l) => l.startsWith("- "));

const REVERSED = [
  "- One approval gate",
  "- The executor hand-off",
  "- Two blocks always shown in full",
  "- The ticket is copied verbatim into the plan file",
  "- The plan file has a working part and a History part",
  "- Blocking questions are answered before the plan",
];

describe("the settled decisions of resolve-issue", () => {
  it("drops the decisions that the run of four phases reverses", () => {
    const lines = decisions();
    expect(lines.filter((l) => REVERSED.some((r) => l.startsWith(r)))).toEqual([]);
  });

  it("does not bring a reversed decision back under other words", () => {
    for (const l of decisions()) {
      expect(l).not.toMatch(/approval gate|copied verbatim|before the plan/i);
    }
  });

  it("keeps the opening words of the decisions that still hold", () => {
    const lines = decisions();
    for (const opening of [
      "- Agents map the code themselves",
      "- Tool-agnostic wording",
      "- Every text a person reads follows the writing guide",
      "- The model and thinking level of each role",
      "- Every commit stays on the local branch",
      "- An Orca worker sends each stop of a run to the coordinator",
    ]) {
      expect(
        lines.some((l) => l.startsWith(opening)),
        opening,
      ).toBe(true);
    }
  });

  it("names ADR-ART-C and ADR-ART-D, each with a link to its file in docs/decisions/", () => {
    const lines = decisions();
    for (const [id, file] of [
      ["ADR-ART-C", "ADR-ART-C-when-a-run-stops-for-the-maintainer.md"],
      ["ADR-ART-D", "ADR-ART-D-the-shape-of-a-run.md"],
    ]) {
      expect(
        lines.some((l) => l.includes(id) && l.includes(`docs/decisions/${file}`)),
        id,
      ).toBe(true);
      expect(existsSync(new URL(`docs/decisions/${file}`, ROOT))).toBe(true);
    }
  });

  it("says what each decision protects", () => {
    expect(decisions().filter((l) => !/protect/i.test(l))).toEqual([]);
  });

  it("lists the builder, the CTO advisor and the independent reviewer, and no role that ADR-ART-D removes", () => {
    const rows = section("Models and thinking levels")
      .filter((l) => l.startsWith("|"))
      .slice(2);
    const table = rows.join("\n");
    for (const file of ["builder.md", "cto-review.md", "pr-reviewer.md"]) {
      expect(table).toContain(`\`${file}\``);
    }
    for (const gone of [
      "executor.md",
      "implementer.md",
      "implementer-escalation.md",
      "code-reviewer.md",
      "code-reviewer-simplicity.md",
      "code-reviewer-deep.md",
      "code-explorer.md",
      "code-architect.md",
    ]) {
      expect(table, gone).not.toContain(gone);
    }
    for (const row of rows) {
      const role = row.split("|")[1].trim();
      expect(role).not.toMatch(/executor|implement|code review|explor|architect/i);
    }
  });

  it("gives each role with a prompt file the model and the thinking level of the header of its prompt", () => {
    let compared = 0;
    const rows = section("Models and thinking levels")
      .filter((l) => l.startsWith("|"))
      .slice(2);
    for (const row of rows) {
      const cells = row.split("|").map((c) => c.trim());
      const prompt = /^`([\w-]+\.md)`$/.exec(cells[2])?.[1];
      if (!prompt || !existsSync(new URL(`agents/${prompt}`, SKILL))) continue;
      const header = readFileSync(new URL(`agents/${prompt}`, SKILL), "utf8").split("---")[1];
      const model = /^model:\s*(\S+)/m.exec(header)?.[1];
      const effort = /^effort:\s*(\S+)/m.exec(header)?.[1];
      const given = /^(\w+), (\w+)\./.exec(cells[cells.length - 2]);
      expect(given, `the last cell of the row of ${prompt}`).not.toBeNull();
      expect([given![1].toLowerCase(), given![2].toLowerCase()], prompt).toEqual([model?.toLowerCase(), effort?.toLowerCase()]);
      compared++;
    }
    expect(compared).toBeGreaterThanOrEqual(3);
  });
});
