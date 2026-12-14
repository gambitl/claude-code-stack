import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PHASES, type PhaseContext } from "../src/phases.js";
import { HEADER_KEYS, PLAN_FORMAT, SECTION_NAMES, readPlan } from "../src/plan/read.js";

const template = readFileSync(
  new URL("../skills/resolve-issue/templates/plan.md", import.meta.url),
  "utf8",
);
const lines = template.split("\n");
const firstSection = lines.findIndex((line) => line.startsWith("## "));
const headerLines = lines
  .slice(1, firstSection)
  .filter((line) => /^[A-Z][A-Za-z ]*:/.test(line));

describe("the plan template", () => {
  it("has the header keys of the format in order", () => {
    expect(headerLines.map((line) => line.split(":")[0])).toEqual([...HEADER_KEYS]);
  });

  it("has the level-2 sections of the format in order", () => {
    const names = lines.filter((line) => line.startsWith("## ")).map((line) => line.slice(3));
    expect(names).toEqual([...SECTION_NAMES]);
  });

  it("names the format and starts every cstack write as not yet", () => {
    const value = (key: string) => headerLines.find((line) => line.startsWith(`${key}:`))?.slice(key.length + 1).trim();
    expect(value("Format")).toBe(PLAN_FORMAT);
    expect(value("Written by")).toBe("not yet");
    expect(value("Status")).toBe("draft");
    expect(value("Approved at")).toBe("not yet");
    expect(value("Ready for review at")).toBe("not yet");
  });

  it("has no unit heading", () => {
    expect(template).not.toMatch(/^### Unit /m);
  });

  it("is read by the plan reader once its header placeholders are filled in", () => {
    const filled = lines
      .map((line, index) => {
        if (index === 0 || index >= firstSection) return line;
        const parsed = /^([A-Z][A-Za-z ]*):\s*(<.*>.*)$/.exec(line);
        if (!parsed) return line;
        const values: Record<string, string> = {
          Date: "2026-11-18",
          "Branch": "feature/x",
          "Target branch": "main",
        };
        return `${parsed[1]}: ${values[parsed[1]] ?? "something"}`;
      })
      .join("\n");
    expect(() => readPlan(filled)).not.toThrow();
    // A fresh template holds only placeholders and the heading of the upstream decisions,
    // so the ticket phase must not count it as a copied ticket.
    const ticket = PHASES.find((phase) => phase.name === "ticket")!;
    const context = {
      plan: readPlan(filled),
      commits: { units: {}, invalid: [] },
      doneAt: {},
      commitOnBranch: () => ({ ref: "main", state: "kept" }),
      reviewerReport: () => undefined,
    } as PhaseContext;
    expect(ticket.done!(context)).toEqual(["Ticket is not filled."]);
  });

  it("describes every line form of version 2 in its comments", () => {
    const section = (name: string) => {
      const start = template.indexOf(`## ${name}\n`);
      const next = template.indexOf("\n## ", start + 1);
      return template.slice(start, next);
    };
    const facts = section("Facts");
    expect(facts).toContain("- <the fact> Source: `<path>`, line <n>: \"<the quoted text>\"");
    expect(facts).toContain("- <the fact> Source: the user, on <YYYY-MM-DD>");
    expect(facts).toContain("none");
    expect(section("Changes to what the ticket fixes")).toContain("- <the change> Blocking question: <n>");
    const negative = section("Negative criteria");
    expect(negative).toContain("<k>. <the criterion, word for word>");
    expect(negative).toContain("none");
  });

  it("lists the lines of a unit of version 4, and its unit comment declares no files and no tests", () => {
    const start = template.indexOf("## Implementation units\n");
    const units = template.slice(start, template.indexOf("\n## ", start + 1));
    expect(units).toContain("- Minimum code: what the unit builds, and what its tests check");
    expect(units).toContain("- Refactor:");
    expect(units).toContain("- Commit message: on one line only");
    expect(units).toContain('- Depends on: unit numbers separated by ", ", or the word none');
    expect(units).toContain(
      "A unit declares no files and no tests. Its implementer writes the code and the tests in the order it wants, and it may change files that the unit does not name.",
    );
    for (const gone of ["- Files:", "- Test:", "- No test:", "- Negative criterion", "- Changes test:"]) {
      expect(units).not.toContain(gone);
    }
  });

  it("names the form YYYY-MM-DD of the date in the answer line of its Blocking questions comment", () => {
    const start = template.indexOf("## Blocking questions\n");
    const section = template.slice(start, template.indexOf("\n## ", start + 1));
    expect(section).toContain("- For: <who can answer it>");
    expect(section).toContain('Write "- Answer: open" until someone answers.');
    expect(section).toContain(
      "- Answer: <the answer, its source and its date in the form YYYY-MM-DD>",
    );
  });

  it("ends a line of Decisions with its date and its source, and asks for no ending about a unit", () => {
    const start = template.indexOf("## Decisions\n");
    const section = template.slice(start, template.indexOf("\n## ", start + 1));
    expect(section).toContain("End each line with its date and its source");
    expect(section).not.toContain("Built by Unit");
    expect(section).not.toContain("Not a behaviour rule.");
  });
});
