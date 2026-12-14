import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import {
  HEADER_KEYS,
  LAST_VERSION_1_READER,
  PLAN_FORMAT,
  PlanFormatError,
  SECTION_NAMES,
  isBranchName,
  readPlan,
} from "../../src/plan/read.js";

const fixture = (name: string) =>
  readFileSync(new URL(`../fixtures/plans/${name}.md`, import.meta.url), "utf8");

const failure = (name: string): PlanFormatError => {
  try {
    readPlan(fixture(name));
  } catch (error) {
    expect(error).toBeInstanceOf(PlanFormatError);
    return error as PlanFormatError;
  }
  throw new Error("the plan file was accepted");
};

const failureOf = (text: string): PlanFormatError => {
  try {
    readPlan(text);
  } catch (error) {
    expect(error).toBeInstanceOf(PlanFormatError);
    return error as PlanFormatError;
  }
  throw new Error("the plan file was accepted");
};

describe("the format version", () => {
  it("ships in a version higher than the last version that reads cstack-plan/1", () => {
    const { version } = JSON.parse(
      readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
    );
    const parts = (text: string) => text.split(".").map(Number);
    const mine = parts(version);
    const last = parts(LAST_VERSION_1_READER);
    const at = mine.findIndex((part, index) => part !== last[index]);
    expect(at).toBeGreaterThanOrEqual(0);
    expect(mine[at]).toBeGreaterThan(last[at]);
  });

  it("refuses a version 1 plan and names the version that wrote it, with the two steps to go back", () => {
    const error = failure("version-1");
    expect(error.exitCode).toBe(3);
    expect(error.message).toBe(
      "This plan file has the format cstack-plan/1. This cstack reads cstack-plan/4. cstack 0.3.1 can read it. To finish this run, install that release, then run `cstack skills install` again.",
    );
  });

  it("refuses a version 1 plan that was never registered and names cstack 0.3.2", () => {
    const text = fixture("version-1").replace(/^Written by: .*$/m, "Written by: not yet");
    const error = failureOf(text);
    expect(error.exitCode).toBe(3);
    expect(error.message).toBe(
      "This plan file has the format cstack-plan/1. This cstack reads cstack-plan/4. cstack 0.3.2 is the last version that reads cstack-plan/1. To finish this run, install that release, then run `cstack skills install` again.",
    );
  });

  it("refuses another unknown version and names the cstack that can read it", () => {
    const error = failure("format-3");
    expect(error.exitCode).toBe(3);
    expect(error.message).toBe(
      "This plan file has the format cstack-plan/5. This cstack reads cstack-plan/4. cstack 9.0.0 can read it.",
    );
  });

  it("never names cstack 0.3.2 for another unknown version that was never registered", () => {
    const text = fixture("format-3").replace(/^Written by: .*$/m, "Written by: not yet");
    const error = failureOf(text);
    expect(error.exitCode).toBe(3);
    expect(error.message).toBe(
      "This plan file has the format cstack-plan/5. This cstack reads cstack-plan/4. The file does not name the cstack version that can read it.",
    );
    expect(error.message).not.toContain("0.3.2");
    expect(error.message).not.toContain("0.5.0");
  });

  const version2 = () => fixture("version-2").replace("Format: cstack-plan/4", "Format: cstack-plan/2");

  it("refuses a version 2 plan and names the version that wrote it, with the two steps to go back", () => {
    const error = failureOf(version2().replace(/^Written by: .*$/m, "Written by: cstack 0.5.0"));
    expect(error.exitCode).toBe(3);
    expect(error.message).toBe(
      "This plan file has the format cstack-plan/2. This cstack reads cstack-plan/4. cstack 0.5.0 can read it. To finish this run, install that release, then run `cstack skills install` again.",
    );
  });

  it("refuses a version 2 plan that was never registered and names cstack 0.5.0, and reads it with the option of the audit and the measure", () => {
    const text = version2().replace(/^Written by: .*$/m, "Written by: not yet");
    const error = failureOf(text);
    expect(error.exitCode).toBe(3);
    expect(error.message).toBe(
      "This plan file has the format cstack-plan/2. This cstack reads cstack-plan/4. cstack 0.5.0 is the last version that reads cstack-plan/2. To finish this run, install that release, then run `cstack skills install` again.",
    );
    expect(readPlan(text, { acceptOlderFormats: true }).units.length).toBeGreaterThan(0);
  });

  it("refuses a file with no Format line and points to the prose skill", () => {
    const error = failure("no-format");
    expect(error.exitCode).toBe(3);
    expect(error.message).toContain("prose skill");
    expect(error.message).toContain("cstack-plan/4");
  });

  it("exports the format name", () => {
    expect(PLAN_FORMAT).toBe("cstack-plan/4");
  });
});

describe("plan format version 4", () => {
  // A plan of version 3 has the unit lines that version 4 removes. The odd units get a Test line, the even units a No test line.
  const asVersion3 = (text: string) =>
    text
      .replace("Format: cstack-plan/4", "Format: cstack-plan/3")
      .replace(/^### Unit (\d+): .*$/gm, (heading, n) => {
        const kind =
          Number(n) % 2 === 1
            ? `- Test: \`test/u${n}.test.ts\`: the case ${n} fails\n  and goes on\n- Negative criterion 1: the case ${n} fails\n  and goes on`
            : `- No test: The unit changes a constant only.\n  It has a second line.`;
        return `${heading}\n- Files: \`src/u${n}.ts\`,\n  \`test/u${n}.test.ts\`\n${kind}\n- Changes test: \`test/u${n}.test.ts\` — The unit changes it.\n  A second line of the reason.`;
      });

  it("reads a unit that holds only Minimum code, Refactor, Commit message and Depends on", () => {
    const plan = readPlan(fixture("full"));
    expect(plan.units).toHaveLength(10);
    expect(plan.units[1]).toStrictEqual({
      number: 2,
      name: "Thing 2",
      line: plan.units[1].line,
      minimumCode: "Write the thing 2.",
      refactor: "None.",
      commitMessage: "feat(cli): add thing 2",
      dependsOn: [1],
    });
    expect("decisions" in plan).toBe(false);
  });

  it("refuses a plan of version 3 for a run, and names 0.6.0 as the release that reads it", () => {
    const text = asVersion3(fixture("full")).replace(/^Written by: .*$/m, "Written by: not yet");
    const error = failureOf(text);
    expect(error.exitCode).toBe(3);
    expect(error.message).toBe(
      "This plan file has the format cstack-plan/3. This cstack reads cstack-plan/4. cstack 0.6.0 is the last version that reads cstack-plan/3. To finish this run, install that release, then run `cstack skills install` again.",
    );
  });

  it("reads a plan of version 3 for cstack audit and cstack measure, and ignores the lines Files, Test, No test, Negative criterion and Changes test of its units", () => {
    const version4 = fixture("full");
    const plan = readPlan(asVersion3(version4), { acceptOlderFormats: true });
    expect(plan.units).toHaveLength(10);
    expect(plan.units.map(({ line, ...rest }) => rest)).toStrictEqual(
      readPlan(version4).units.map(({ line, ...rest }) => rest),
    );
    expect(plan.header.Format).toBe("cstack-plan/3");
  });

  it("refuses a Files line before Depends on in a plan of version 4, as a line that does not belong to the unit", () => {
    const text = fixture("approved").replace("### Unit 1: Thing 1\n", "### Unit 1: Thing 1\n- Files: `src/a1.ts`\n");
    const line = text.split("\n").findIndex((row) => row.startsWith("- Files:")) + 1;
    expect(failureOf(text).problems).toEqual([
      {
        line,
        rule: "This line does not belong to the unit. Write one of the unit lines in their fixed order, or indent a continued line by two spaces.",
      },
    ]);
  });
});

describe("the sections of version 2", () => {
  it("reads the version 2 example", () => {
    const plan = readPlan(fixture("version-2"));
    expect(plan.sections.map((section) => section.name)).toEqual([...SECTION_NAMES]);
    for (const name of ["Negative criteria", "Facts", "Changes to what the ticket fixes"]) {
      expect(plan.sections.find((section) => section.name === name)?.filled).toBe(true);
    }
    expect(plan.units.map((unit) => unit.number)).toEqual([1, 2, 3]);
  });

  it.each(["Negative criteria", "Facts", "Changes to what the ticket fixes"])(
    "refuses a version 2 plan that has no section %s",
    (name) => {
      const text = fixture("version-2").replace(new RegExp(`^## ${name}$`, "m"), "## Notes");
      const found = failureOf(text).problems;
      expect(found).toContainEqual(
        expect.objectContaining({ rule: `The section ${name} is missing.` }),
      );
    },
  );
});

describe("the sections of version 2 and their content lines", () => {
  it("keeps the content lines of each section, without blank, comment and placeholder lines", () => {
    const text = fixture("approved").replace(
      "## Review log\n\n<!-- later -->",
      "## Review log\n\nFirst line.\n\n<!-- a comment -->\n<a placeholder>\n  Indented line.",
    );
    const section = readPlan(text).sections.find((candidate) => candidate.name === "Review log");
    expect(section?.contentLines).toEqual(["First line.", "  Indented line."]);
  });

  it("keeps the line numbers of the placeholder lines of each section, never a comment line", () => {
    const text = fixture("approved").replace(
      "## Review log\n\n<!-- later -->",
      "## Review log\n\nFirst line.\n\n<!-- a comment -->\n<a placeholder>\n  <an indented placeholder>  \nLast line.",
    );
    const lines = text.split("\n");
    const numbers = [lines.indexOf("<a placeholder>") + 1, lines.indexOf("  <an indented placeholder>  ") + 1];
    const sections = readPlan(text).sections;
    const review = sections.find((candidate) => candidate.name === "Review log");
    expect(review?.placeholderLines).toEqual(numbers);
    expect(review?.contentLines).toEqual(["First line.", "Last line."]);
    const handOff = sections.find((candidate) => candidate.name === "Hand-off log");
    expect(handOff?.placeholderLines).toEqual([]);
  });
});

describe("a valid plan file", () => {
  let plan: ReturnType<typeof readPlan>;
  beforeAll(() => {
    plan = readPlan(fixture("ticket-with-code-block"));
  });

  it("reads the header values", () => {
    expect(plan.header["Target branch"]).toBe("main");
    expect(plan.header["Approved at"]).toBe("2026-11-18T14:32:05+01:00");
    expect(plan.header["Ready for review at"]).toBe("not yet");
    expect(Object.keys(plan.header)).toEqual([...HEADER_KEYS]);
  });

  it("does not read a line inside a fence or a comment as a heading", () => {
    const texts = plan.headings.map((heading) => heading.text);
    expect(texts).not.toContain("this is a shell comment, not a heading");
    expect(texts).not.toContain("Not a heading");
    expect(plan.headings.filter((heading) => heading.level === 3).map((h) => h.text)).toEqual([
      "Scope",
      "Decisions already taken upstream",
    ]);
  });

  it("gives the range and the filled flag of every section", () => {
    expect(plan.sections.map((section) => section.name)).toEqual([...SECTION_NAMES]);
    expect(plan.sections[0]).toMatchObject({ name: "Ticket", first: 15, last: 27, filled: true });
    const byName = Object.fromEntries(plan.sections.map((s) => [s.name, s]));
    expect(byName["Briefing"].filled).toBe(false);
    expect(byName["Hand-off log"].filled).toBe(false);
    expect(byName["History"].filled).toBe(true);
    expect(plan.sections.at(-1)!.last).toBe(readFileSync(
      new URL("../fixtures/plans/ticket-with-code-block.md", import.meta.url), "utf8",
    ).trimEnd().split("\n").length + 1);
  });
});

describe("a broken plan file", () => {
  const problems = (name: string) => failure(name).problems;

  it("flags a ticket heading left at level 2", () => {
    expect(problems("ticket-heading-level-2")).toContainEqual(
      expect.objectContaining({ line: 17, rule: expect.stringContaining("Scope") }),
    );
  });

  it("flags two sections in the wrong order", () => {
    const found = problems("sections-wrong-order");
    expect(found.some((p) => p.rule.includes("order"))).toBe(true);
  });

  it("flags a fence that never closes at the line where it opened", () => {
    expect(problems("fence-never-closes")).toContainEqual(
      expect.objectContaining({ line: 17, rule: expect.stringContaining("fence") }),
    );
  });

  it("flags an unknown Status", () => {
    expect(problems("unknown-status")).toContainEqual(
      expect.objectContaining({ line: 11, rule: expect.stringContaining("Status") }),
    );
  });

  it("flags a malformed Approved at", () => {
    expect(problems("bad-approved-at")).toContainEqual(
      expect.objectContaining({ line: 12, rule: expect.stringContaining("Approved at") }),
    );
  });

  it("flags a Target branch that starts with a dash", () => {
    expect(problems("target-branch-option")).toContainEqual(
      expect.objectContaining({ line: 9, rule: expect.stringContaining("Target branch") }),
    );
  });

  it("flags a header value left as a placeholder", () => {
    expect(problems("placeholder-value")).toContainEqual(
      expect.objectContaining({ line: 6, rule: expect.stringContaining("placeholder") }),
    );
  });

  it("puts every problem with its line in the message", () => {
    expect(failure("unknown-status").message).toContain("line 11");
  });
});

describe("the units, the questions and the pull request", () => {
  let approved: ReturnType<typeof readPlan>;
  beforeAll(() => {
    approved = readPlan(fixture("approved"));
  });

  it("reads the units with their lines and dependencies", () => {
    expect(approved.units.map((unit) => unit.number)).toEqual([1, 2, 3]);
    expect(approved.units[0]).toMatchObject({
      number: 1,
      name: "Thing 1",
      line: 45,
      commitMessage: "feat(cli): add a1",
      dependsOn: [],
    });
  });

  it("reads a unit with a continued field and a dependency", () => {
    expect(approved.units[1]).toMatchObject({
      minimumCode: "Write the page, then link it from the index.",
      dependsOn: [1],
    });
  });

  it("reads the optional lines of a unit", () => {
    expect(approved.units[2]).toMatchObject({
      dependsOn: [1, 2],
      designSpecification: "none",
      blocked: "waiting for a decision",
    });
  });

  it("refuses an empty Blocked line, because a unit is blocked only with a reason", () => {
    const text = fixture("approved").replace("- Blocked: waiting for a decision", "- Blocked:");
    let error: unknown;
    try {
      readPlan(text);
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(PlanFormatError);
    expect((error as PlanFormatError).problems).toContainEqual(
      expect.objectContaining({ line: 64, rule: expect.stringContaining("Blocked") }),
    );
  });

  it("reads the blocking questions, one open and one answered", () => {
    expect(approved.blockingQuestions).toEqual([
      {
        number: 1,
        title: "Which flag",
        line: 73,
        text: "Should the flag be long?",
        for: "the maintainer",
        answer: "Yes, long. The maintainer, 2026-11-18.",
        open: false,
      },
      expect.objectContaining({ number: 2, answer: "open", open: true }),
    ]);
    expect(approved.pullRequest).toBeUndefined();
  });

  it("reads a ready plan: no questions, and the title and body of the pull request", () => {
    const ready = readPlan(fixture("ready-for-review"));
    expect(ready.blockingQuestions).toEqual([]);
    expect(ready.pullRequest?.title).toBe("feat(cli): read the plan file");
    expect(ready.pullRequest?.body).toContain("```bash\n## not a heading of the plan\nnpm test\n```");
    expect(ready.pullRequest?.body).toContain("\n## Summary\n");
    expect(ready.pullRequest?.body).not.toContain("````");
  });

  it("reads a plan with no units and the word none as no questions", () => {
    const plan = readPlan(fixture("ticket-with-code-block"));
    expect(plan.units).toEqual([]);
    expect(plan.blockingQuestions).toEqual([]);
  });

  it.each([
    ["unit-gap", 51, "Unit 2"],
    ["depends-missing", 49, "Unit 4"],
    ["question-no-answer", 73, "Answer"],
    ["question-none-with-question", 73, "none"],
    ["pr-no-block", 91, "four"],
  ])("flags %s at line %i", (name, line, word) => {
    const found = failure(name).problems;
    expect(found).toContainEqual(
      expect.objectContaining({ line, rule: expect.stringContaining(word) }),
    );
  });
});

describe("the negative criteria", () => {
  const base = fixture("version-2");
  const swap = (from: string, to: string) => {
    const text = base.replace(from, to);
    expect(text).not.toBe(base);
    return text;
  };
  const lineOf = (text: string, needle: string) => text.split("\n").findIndex((row) => row.includes(needle)) + 1;
  const noUnitLines = (text: string) => text.replace(/^- Negative criterion .*\n(  .*\n)*/gm, "");
  const CRITERIA = "1. The command never changes the plan file.\n2. The reader never accepts a plan with no Format line.";

  it("reads the numbered negative criteria", () => {
    const plan = readPlan(base);
    expect(plan.negativeCriteria).toEqual([
      { number: 1, line: lineOf(base, "1. The command never"), text: "The command never changes the plan file." },
      { number: 2, line: lineOf(base, "2. The reader never"), text: "The reader never accepts a plan with no Format line." },
    ]);
  });

  it("reads the word none as no negative criterion", () => {
    const plan = readPlan(noUnitLines(swap(CRITERIA, "none")));
    expect(plan.negativeCriteria).toEqual([]);
  });

  it("refuses a criterion line that is not in the form <k>. <criterion>", () => {
    const text = noUnitLines(swap("2. The reader never", "- The reader never"));
    const error = failureOf(text);
    expect(error.message).toContain(`line ${lineOf(text, "- The reader never")}:`);
    expect(error.message).toContain("<k>. <criterion>");
  });

  it("refuses a criterion whose number is out of place", () => {
    const text = noUnitLines(swap("2. The reader never", "3. The reader never"));
    const error = failureOf(text);
    expect(error.message).toContain(`line ${lineOf(text, "3. The reader never")}: Negative criterion 3 is out of place`);
    expect(error.message).toContain("number 2 comes here");
  });

  it("refuses the word none next to a criterion", () => {
    const text = noUnitLines(swap(CRITERIA, `${CRITERIA}\nnone`));
    const error = failureOf(text);
    expect(error.message).toContain(`line ${lineOf(text, "2. The reader never") + 1}:`);
    expect(error.message).toContain("The word `none` cannot sit next to a negative criterion");
  });

});

describe("isBranchName", () => {
  it.each(["main", "gambitl/plan-format", "release/1.2+x", "a_b"])("accepts %s", (name) => {
    expect(isBranchName(name)).toBe(true);
  });

  it.each([
    "",
    "-x",
    "/x",
    ".x",
    "x/",
    "x.",
    "x.lock",
    "a..b",
    "a//b",
    "a b",
    "café",
    "--upload-pack=x",
  ])("refuses %j", (name) => {
    expect(isBranchName(name)).toBe(false);
  });
});

describe("Windows line endings", () => {
  it("reads a plan with CRLF line endings like the same plan with LF", () => {
    const text = fixture("approved");
    expect(readPlan(text.replace(/\n/g, "\r\n"))).toEqual(readPlan(text));
  });
});

describe("the facts and their sources", () => {
  const base = fixture("version-2");
  const FILE_FACT = '- The reader is in one file. Source: `src/plan/read.ts`, line 1: "export const PLAN_FORMAT"';
  const USER_FACT = "- The maintainer chose a long flag. Source: the user, on 2026-11-18";
  const swap = (from: string, to: string) => {
    const text = base.replace(from, to);
    expect(text).not.toBe(base);
    return text;
  };
  const lineOf = (text: string, needle: string) => text.split("\n").findIndex((row) => row.includes(needle)) + 1;
  const refused = (replacement: string, message: string) => {
    const text = swap(FILE_FACT, replacement);
    const error = failureOf(text);
    expect(error.message).toContain(`line ${lineOf(text, replacement)}: `);
    expect(error.message).toContain(message);
  };

  it("reads a fact with a file source, its line and its quoted text", () => {
    const plan = readPlan(base);
    expect(plan.facts[0]).toEqual({
      line: lineOf(base, "The reader is in one file."),
      text: "The reader is in one file.",
      source: { kind: "file", path: "src/plan/read.ts", line: 1, quote: "export const PLAN_FORMAT" },
    });
  });

  it("reads a fact with a user source and its date", () => {
    const plan = readPlan(base);
    expect(plan.facts[1]).toEqual({
      line: lineOf(base, "The maintainer chose"),
      text: "The maintainer chose a long flag.",
      source: { kind: "user", date: "2026-11-18" },
    });
    expect(plan.facts).toHaveLength(2);
  });

  it("reads the word none as no fact", () => {
    const plan = readPlan(swap(`${FILE_FACT}\n${USER_FACT}`, "none"));
    expect(plan.facts).toEqual([]);
  });

  it("reads a quoted text that holds Source: and double quotes", () => {
    const text = swap(FILE_FACT, '- The reader says Source: here. Source: `src/plan/read.ts`, line 5: "a \\"x\\" Source: `a.ts`, line 2: \\"y\\" end"');
    const plan = readPlan(text);
    expect(plan.facts[0]).toEqual({
      line: lineOf(text, "The reader says"),
      text: "The reader says Source: here.",
      source: { kind: "file", path: "src/plan/read.ts", line: 5, quote: 'a \\"x\\" Source: `a.ts`, line 2: \\"y\\" end' },
    });
  });

  it("ignores spaces at the end of a fact line", () => {
    expect(readPlan(swap(USER_FACT, `${USER_FACT}   `)).facts[1].source).toEqual({ kind: "user", date: "2026-11-18" });
  });

  it("refuses a fact line with no source", () => {
    refused("- The reader is in one file.", "has no ` Source: `");
  });

  it("refuses a file source with no quoted text", () => {
    refused("- The reader is in one file. Source: `src/plan/read.ts`, line 1", "quoted text");
    refused('- The reader is in one file. Source: `src/plan/read.ts`, line 1: ""', "quoted text");
  });

  it("refuses a source line number of 0", () => {
    refused('- The reader is in one file. Source: `src/plan/read.ts`, line 0: "x"', "from 1");
  });

  it("refuses a user source with no date", () => {
    refused("- The maintainer chose a long flag. Source: the user", "the user, on <YYYY-MM-DD>");
  });

  it("refuses a user date that is not YYYY-MM-DD", () => {
    refused("- The maintainer chose a long flag. Source: the user, on 18/11/2026", "YYYY-MM-DD");
  });

  it("refuses an absolute source path", () => {
    refused('- The reader is in one file. Source: `/src/plan/read.ts`, line 1: "x"', "starts with /");
  });

  it("refuses a source path with a .. part", () => {
    refused('- The reader is in one file. Source: `../src/read.ts`, line 1: "x"', ".. part");
  });

  it("refuses a fact line that does not start with - ", () => {
    refused('The reader is in one file. Source: `a.ts`, line 1: "x"', "- <the fact> Source:");
  });

  it("refuses the word none next to a fact", () => {
    const text = swap(USER_FACT, `${USER_FACT}\nnone`);
    const error = failureOf(text);
    expect(error.message).toContain(`line ${lineOf(text, USER_FACT) + 1}: The word \`none\` cannot sit next to a fact`);
  });
});

describe("the changes to what the ticket fixes", () => {
  const base = fixture("version-2");
  const CHANGE = "- The flag is long, not short. Blocking question: 1";
  const swap = (from: string, to: string) => {
    const text = base.replace(from, to);
    expect(text).not.toBe(base);
    return text;
  };
  const lineOf = (text: string, needle: string) => text.split("\n").findIndex((row) => row.includes(needle)) + 1;

  it("reads each change with the number of its blocking question", () => {
    const text = swap(CHANGE, `${CHANGE}\n- The name is short. Blocking question: 2   `);
    const plan = readPlan(text);
    expect(plan.ticketChanges).toEqual([
      { line: lineOf(text, "The flag is long"), text: "The flag is long, not short.", question: 1 },
      { line: lineOf(text, "The name is short"), text: "The name is short.", question: 2 },
    ]);
  });

  it("reads the word none as no change", () => {
    expect(readPlan(swap(CHANGE, "none")).ticketChanges).toEqual([]);
  });

  it("refuses a change line with no blocking question number", () => {
    for (const row of ["- The flag is long, not short.", "- The flag is long. Blocking question: x", "- The flag is long. Blocking question: 0", "The flag is long. Blocking question: 1"]) {
      const text = swap(CHANGE, row);
      const error = failureOf(text);
      expect(error.message).toBe(
        `line ${lineOf(text, row)}: A change line is \`- <the change> Blocking question: <n>\`, with <n> the number of a blocking question. Write the word \`none\` when the plan changes nothing that the ticket fixes.`,
      );
    }
  });

  it("refuses the word none next to a change", () => {
    const text = swap(CHANGE, `${CHANGE}\nnone`);
    const error = failureOf(text);
    expect(error.message).toBe(
      `line ${lineOf(text, CHANGE) + 1}: The word \`none\` cannot sit next to a change. Remove it.`,
    );
  });
});

describe("the line for a ticket with no new behaviour", () => {
  const base = fixture("approved");
  const withLines = (body: string) => {
    const text = base.replace("## Implementation units\n\n", `## Implementation units\n\n${body}\n\n`);
    expect(text).not.toBe(base);
    return text;
  };
  const lineOf = (text: string, needle: string) => text.split("\n").findIndex((row) => row.includes(needle)) + 1;

  it("reads the line No new behaviour above the first unit, with its reason", () => {
    const text = withLines("No new behaviour:  the change only moves code  ");
    expect(readPlan(text).noNewBehaviour).toEqual({
      line: lineOf(text, "No new behaviour:"),
      reason: "the change only moves code",
    });
  });

  it("gives no line when the units section has none, and still reads the units", () => {
    const plan = readPlan(base);
    expect("noNewBehaviour" in plan).toBe(false);
    expect(plan.units.length).toBeGreaterThan(0);
    const above = readPlan(withLines("No new behaviour: above"));
    expect(above.noNewBehaviour?.reason).toBe("above");
    expect(above.units.map((unit) => unit.number)).toEqual(plan.units.map((unit) => unit.number));
  });

  it("refuses a second line No new behaviour and a line with no reason", () => {
    const twice = withLines("No new behaviour: one\nNo new behaviour: two");
    const second = failureOf(twice);
    expect(second.problems).toEqual([
      { line: twice.split("\n").lastIndexOf("No new behaviour: two") + 1, rule: "The line `No new behaviour:` comes once in the plan." },
    ]);
    const empty = withLines("No new behaviour:   ");
    expect(failureOf(empty).problems).toEqual([
      { line: lineOf(empty, "No new behaviour:"), rule: "The line `No new behaviour:` needs a reason after the colon." },
    ]);
  });
});
