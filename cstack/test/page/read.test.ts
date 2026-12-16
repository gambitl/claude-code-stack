import { describe, expect, it } from "vitest";
import { readPage } from "../../src/page/read.js";

const FACT = "- The tool reads pages. Source: the ticket #245";
const PR = ["Title: Read the page", "````markdown", "Body line", "````"];

function page(parts: { facts?: string[]; decisions?: string[]; pr?: string[]; extra?: string[]; before?: string[] } = {}): string {
  return [
    "# Page",
    ...(parts.before ?? []),
    "",
    "## Sourced facts",
    ...(parts.facts ?? [FACT]),
    "",
    "## Decisions taken alone",
    ...(parts.decisions ?? ["- Keep it small."]),
    "",
    "## Pull request",
    ...(parts.pr ?? PR),
    "",
    ...(parts.extra ?? []),
  ].join("\n");
}

describe("readPage()", () => {
  it("refuses a fact with no source, at its line, with its place", () => {
    const result = readPage(page({ facts: ["- A fact with no source."] }));
    expect(result.problems).toHaveLength(1);
    expect(result.problems[0]).toMatchObject({ line: 4, place: "Sourced facts" });
  });

  it("reads the facts, the decisions and the pull request of a page in its three forms", () => {
    const result = readPage(page());
    expect(result.problems).toEqual([]);
    expect(result.facts).toEqual([{ line: 4, text: "The tool reads pages.", source: { kind: "ticket", key: "#245" } }]);
    expect(result.decisions).toEqual([{ line: 7, text: "Keep it small." }]);
    expect(result.pullRequest).toEqual({ title: "Read the page", body: "Body line" });
  });

  it("names the missing place", () => {
    const text = page().replace("## Decisions taken alone", "## Something else");
    const result = readPage(text);
    const missing = result.problems.find((problem) => problem.place === "Decisions taken alone");
    expect(missing?.rule).toBe("The page has no heading `## Decisions taken alone`. Write it once, at level 2, with its English name.");
    expect(missing?.line).toBe(text.split("\n").length - 1);
  });

  it("gives line 1 for a missing place of an empty page", () => {
    const result = readPage("");
    expect(result.problems.map((problem) => problem.line)).toEqual([1, 1, 1]);
    expect(result.pullRequest).toBeUndefined();
  });

  it("ignores a fixed heading inside a code fence", () => {
    const text = ["```", "## Pull request", "not yet", "```", "## Sourced facts", "none", "## Decisions taken alone", "none"].join("\n");
    const result = readPage(text);
    expect(result.problems.map((problem) => problem.rule)).toEqual([
      "The page has no heading `## Pull request`. Write it once, at level 2, with its English name.",
    ]);
  });

  it("reads a page written in French with the three English headings", () => {
    const text = page({ facts: ["- L'outil lit les pages. Source: the user, on 2026-12-15"], decisions: ["- Garder simple."] });
    const result = readPage(text);
    expect(result.problems).toEqual([]);
    expect(result.facts[0].source).toEqual({ kind: "user", date: "2026-12-15" });
  });

  it("reads the sources of a ticket and of the user", () => {
    const result = readPage(page({ facts: [FACT, "- It was asked. Source: the user, on 2026-12-15"] }));
    expect(result.facts.map((fact) => fact.source.kind)).toEqual(["ticket", "user"]);
  });

  it("accepts none in each list and not yet for the pull request", () => {
    const result = readPage(page({ facts: ["none"], decisions: ["none"], pr: ["not yet"] }));
    expect(result.problems).toEqual([]);
    expect(result.facts).toEqual([]);
    expect(result.decisions).toEqual([]);
    expect(result.pullRequest).toBe("not yet");
  });

  it("refuses a repeated heading", () => {
    const result = readPage(page({ extra: ["## Pull request", "not yet"] }));
    expect(result.problems).toEqual([
      { line: 15, place: "Pull request", rule: "The heading `## Pull request` appears a second time here. Each fixed place appears once." },
    ]);
  });

  it("refuses a sentence in the decisions", () => {
    const result = readPage(page({ decisions: ["A plain sentence."] }));
    expect(result.problems).toEqual([{ line: 7, place: "Decisions taken alone", rule: "A decision line is `- <the decision>`." }]);
  });

  it("refuses none next to a fact", () => {
    const result = readPage(page({ facts: [FACT, "none"] }));
    expect(result.problems).toEqual([{ line: 5, place: "Sourced facts", rule: "The word `none` cannot sit next to a fact. Remove it." }]);
  });

  it("refuses an empty place at its heading", () => {
    const result = readPage(page({ decisions: [] }));
    expect(result.problems).toEqual([
      { line: 6, place: "Decisions taken alone", rule: "The place is empty. Write one line per decision, or the word `none`." },
    ]);
  });

  it("refuses a bad form of the pull request at the first bad line", () => {
    const result = readPage(page({ pr: ["Title: T", "Some text"] }));
    expect(result.problems).toHaveLength(1);
    expect(result.problems[0]).toMatchObject({ line: 11, place: "Pull request" });
    expect(result.pullRequest).toBeUndefined();
  });

  it("reads the visuals with their lines", () => {
    const result = readPage(page({ before: ["![Chart](chart.svg)", "![Sketch](sketch.html)"] }));
    expect(result.problems).toEqual([]);
    expect(result.visuals).toEqual([
      { line: 2, title: "Chart", name: "chart.svg" },
      { line: 3, title: "Sketch", name: "sketch.html" },
    ]);
  });

  it("ignores a visual in a fence or in inline code, and returns a name given twice once", () => {
    const result = readPage(
      page({ before: ["```", "![A](a.svg)", "```", "Text `![B](b.svg)` here", "![C](c.svg) and ![C again](c.svg)"] }),
    );
    expect(result.problems).toEqual([]);
    expect(result.visuals.map((visual) => visual.name)).toEqual(["c.svg"]);
  });

  it.each(["../../../../hooks/pre-commit.html", "sub/chart.svg", ".hidden.svg", "https://example.com/a.svg", "chart.png"])(
    "refuses the target %s",
    (target) => {
      const result = readPage(page({ before: [`![X](${target})`] }));
      expect(result.visuals).toEqual([]);
      expect(result.problems).toHaveLength(1);
      expect(result.problems[0].rule).toBe(
        `The visual \`${target}\` is not a plain file name. Its name uses only letters, digits, dots, dashes and underscores, starts with a letter or a digit, and ends with \`.svg\` or \`.html\`.`,
      );
      expect(result.problems[0].place).toBeUndefined();
    },
  );

  it("refuses two names that differ only by case, at the line of the second", () => {
    const result = readPage(page({ before: ["![A](Chart.svg)", "![B](chart.svg)"] }));
    expect(result.problems).toEqual([
      {
        line: 3,
        rule: "The visuals `Chart.svg` and `chart.svg` differ only by the case of their letters. macOS sees them as one file, so give them names that differ in another way.",
      },
    ]);
  });

  it("reports a fence that never closes, with no place", () => {
    const result = readPage(page({ before: ["~~~", "text"] }));
    expect(result.problems.some((problem) => problem.place === undefined && problem.rule.startsWith("A code fence opened here"))).toBe(true);
  });
});
