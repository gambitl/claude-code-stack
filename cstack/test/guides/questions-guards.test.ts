import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const guide = () => readFileSync(new URL("../../guides/resolve-issue/questions.md", import.meta.url), "utf8");
const template = () =>
  readFileSync(new URL("../../skills/resolve-issue/templates/plan.md", import.meta.url), "utf8");

/** The text of a section: from its heading to the next heading of the same level. */
function section(text: string, heading: string): string {
  const start = text.indexOf(`\n## ${heading}\n`);
  expect(start, `no section "${heading}"`).toBeGreaterThanOrEqual(0);
  const rest = text.slice(start + 1);
  const next = rest.slice(3).search(/\n## /);
  return next < 0 ? rest : rest.slice(0, next + 3);
}

const NEGATIVE = [
  'A negative criterion is an acceptance criterion of the ticket that says something is refused or never happens.',
  'It counts whether or not the ticket labels it "(negative)".',
  "Copy each one under `## Negative criteria` in the plan file, word for word, as `<k>. <the criterion>`.",
  "Number them from 1, and keep each criterion on one line.",
  "When the ticket has none, write the single word `none`.",
  "Remove the placeholder line of the template, because cstack refuses a placeholder left next to real lines.",
];

const FACTS = [
  "A fact is a claim about the code or about production that the plan relies on.",
  "Write each fact that a tested answer or the code mapping gives under `## Facts`, on one line, with its source, as the template comment says.",
  "A source from the code names the file, one line number and the text of that line in quotes.",
  "Nothing may follow the source: a full stop after the closing quote or after the date makes cstack refuse the line.",
  "A fact that no file of the repository shows, such as a fact about production, is a blocking question for the user.",
  "Its answer becomes a fact whose source is the user and the date.",
  "A change to something that the ticket fixes, such as a function signature or a message, is a blocking question too.",
  "Write the change under `## Changes to what the ticket fixes`, with the number of that question.",
];

describe("questions guide: negative criteria", () => {
  it("puts the section right after Draft the open questions", () => {
    const text = guide();
    const headings = [...text.matchAll(/^## (.*)$/gm)].map((m) => m[1]);
    const i = headings.indexOf("Draft the open questions");
    expect(headings[i + 1]).toBe("Negative criteria");
  });
  for (const sentence of NEGATIVE) {
    it(`says: ${sentence.slice(0, 50)}`, () => {
      expect(section(guide(), "Negative criteria")).toContain(sentence);
    });
  }
});

describe("questions guide: facts", () => {
  it("puts the section right after Negative criteria", () => {
    const headings = [...guide().matchAll(/^## (.*)$/gm)].map((m) => m[1]);
    expect(headings[headings.indexOf("Negative criteria") + 1]).toBe("Facts");
  });
  for (const sentence of FACTS) {
    it(`says: ${sentence.slice(0, 50)}`, () => {
      expect(section(guide(), "Facts")).toContain(sentence);
    });
  }
});

describe("questions guide: ask once", () => {
  it("shows the numbered list of negative criteria after the short version", () => {
    const sentence =
      "When `## Negative criteria` lists criteria, show that numbered list after the short version, so that the user can correct it.";
    const ask = section(guide(), "Ask once");
    expect(ask).toContain(sentence);
    expect(ask.indexOf("You may add one sentence of your own before it.")).toBeLessThan(ask.indexOf(sentence));
  });
});

describe("questions guide: no plan while a blocking question is open", () => {
  it("says that cstack next --done questions refuses an open answer", () => {
    const text = section(guide(), "No plan while a blocking question is open");
    expect(text).toContain(
      "`cstack next --done questions` refuses to close this phase while any answer under `## Blocking questions` is open.",
    );
    expect(text).toContain("cstack counts an answer as open until it holds a real date in the form YYYY-MM-DD.");
    expect(text).not.toContain("cstack refuses the `plan` phase while any answer");
  });
});

describe("questions guide: block of mandatory steps", () => {
  const steps = () => {
    const block = guide().match(/<!-- mandatory steps\n([\s\S]*?)-->/);
    expect(block, "no block").not.toBeNull();
    return block![1].trim().split("\n");
  };
  it("starts with write-negative-criteria", () => {
    expect(steps()[0]).toBe("action: write-negative-criteria");
  });
  it("lists write-facts right after write-blocking-questions", () => {
    const s = steps();
    expect(s[s.indexOf("action: write-blocking-questions") + 1]).toBe("action: write-facts");
  });
});

describe("plan template: who fills the sections", () => {
  it("says phase questions fills Negative criteria", () => {
    const text = section(template(), "Negative criteria");
    expect(text).toContain("Phase questions fills this section.");
    expect(text).not.toContain("Phase ticket fills this section.");
  });
  it("says phases questions and plan fill Facts", () => {
    const text = section(template(), "Facts");
    expect(text).toContain("Phases questions and plan fill this section.");
    expect(text).not.toContain("Phase plan fills this section.");
  });
});
