import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readPage } from "../../src/page/read.js";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const skill = read("skills/resolve-issue/SKILL.md");
const understand = read("guides/resolve-issue/understand.md");
const template = read("skills/resolve-issue/templates/page.md");

describe("the entry skill and the understand guide", () => {
  for (const [name, text] of [
    ["SKILL.md", skill],
    ["understand.md", understand],
  ] as const) {
    for (const banned of ["plan file", "docs/plans/", "executor", "implementer"]) {
      it(`${name} never names ${banned}`, () => {
        expect(text.toLowerCase()).not.toContain(banned);
      });
    }
  }

  it("keeps SKILL.md and understand.md at 1451 words or fewer together", () => {
    const count = (text: string) => text.split(/[ \t\n\r\f\v]+/).filter(Boolean).length;
    expect(count(skill) + count(understand)).toBeLessThanOrEqual(1451);
  });

  it("SKILL.md names the stops of a run and the run state", () => {
    for (const text of ["a blocked ticket", "a verdict `stop` of the CTO advisor", "an advisor that failed", "a stop of the builder", "a missed stop"]) {
      expect(skill).toContain(text);
    }
    expect(skill).toContain("**The run state**");
  });
});

describe("the understand guide", () => {
  it("sends the question of a blocked ticket to the coordinator when the session is an Orca worker", () => {
    expect(understand).toContain(
      "When this session is an Orca worker, send the question to the coordinator as `cstack guide coordinator-questions` says.",
    );
    expect(understand).toContain("`cstack report submit question --topic blocked --run <run name>`");
    expect(understand).toContain("Record the answer with `cstack report submit answer --run <run name>`.");
  });

  it("stores the page outside the worktree with cstack page save", () => {
    expect(understand).toContain("temporary folder of the system");
    expect(understand).toContain("`cstack page save <file> --run <run name>`");
    expect(understand).toContain("`templates/page.md`");
  });

  it("copies the comments of the ticket onto the page, because cstack tracker read returns none", () => {
    expect(understand).toContain("`cstack tracker read` returns no comments");
  });
});

describe("the template of the page", () => {
  it("holds the three fixed places in the form that cstack reads, with no problem", () => {
    const page = readPage(template);
    expect(page.problems).toEqual([]);
    expect(page.facts).toEqual([]);
    expect(page.decisions).toEqual([]);
    expect(page.pullRequest).toBe("not yet");
  });

  it("holds the free parts that the run fills", () => {
    for (const heading of ["What the ticket asks", "Comments that matter", "Rules of the brief", "Approach", "Questions for a person outside the run"]) {
      expect(template).toContain(`## ${heading}\n`);
    }
  });
});
