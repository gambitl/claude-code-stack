import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PHASES } from "../../src/phases.js";
import { readPlan } from "../../src/plan/read.js";
import type { PlanFact } from "../../src/plan/read.js";

let root = "";

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "cstack-facts-"));
  mkdirSync(join(root, "src"));
  writeFileSync(join(root, "src", "a.ts"), "export const one = 1;\n    const two = 2;  \n// the end\n");
});

afterEach(() => {
  try {
    chmodSync(join(root, "src", "locked.ts"), 0o644);
  } catch {
    // The file exists only in one case.
  }
  rmSync(root, { recursive: true, force: true });
});

function file(path: string, line: number, quote: string, planLine = 40): PlanFact {
  return { line: planLine, text: "a fact", source: { kind: "file", path, line, quote } };
}

function user(date: string, planLine: number): PlanFact {
  return { line: planLine, text: "a fact", source: { kind: "user", date } };
}

async function check(facts: PlanFact[]): Promise<string[]> {
  const { factProblems } = await import("../../src/plan/approval.js");
  return factProblems(root, facts);
}

const wrong = (line: number, path = "src/a.ts") => `The fact at line 40 of the plan: line ${line} of \`${path}\` does not hold the quoted text.`;
const ends = (line: number, path = "src/a.ts") => `The fact at line 40 of the plan: the file \`${path}\` ends before line ${line}.`;

describe("factProblems()", () => {
  it("passes a fact whose quote is a part of its line", async () => {
    expect(await check([file("src/a.ts", 1, "const one")])).toEqual([]);
  });

  it("ignores the spaces at the two ends of the line and of the quote", async () => {
    expect(await check([file("src/a.ts", 2, " const two = 2; ")])).toEqual([]);
  });

  it("refuses a fact whose quote is not on its line", async () => {
    expect(await check([file("src/a.ts", 2, "the end")])).toEqual([wrong(2)]);
  });

  it("compares the quote with its case", async () => {
    expect(await check([file("src/a.ts", 1, "Export const")])).toEqual([wrong(1)]);
  });

  it("refuses a quote that holds only spaces", async () => {
    expect(await check([file("src/a.ts", 1, "   ")])).toEqual(["The fact at line 40 of the plan: its quoted text holds only spaces."]);
  });

  it("refuses a fact whose file does not exist", async () => {
    expect(await check([file("src/missing-zq7.ts", 1, "x")])).toEqual(["The fact at line 40 of the plan: the file `src/missing-zq7.ts` does not exist."]);
  });

  it("refuses a line past the end of the file", async () => {
    expect(await check([file("src/a.ts", 4, "x")])).toEqual([ends(4)]);
  });

  it("refuses a folder", async () => {
    expect(await check([file("src", 1, "x")])).toEqual(["The fact at line 40 of the plan: `src` is not a regular file."]);
  });

  it("refuses a named pipe without reading it", async () => {
    execFileSync("mkfifo", [join(root, "src", "pipe")]);
    expect(await check([file("src/pipe", 1, "x")])).toEqual(["The fact at line 40 of the plan: `src/pipe` is not a regular file."]);
  });

  it("refuses a file that cannot be read", async (ctx) => {
    if (process.getuid?.() === 0) ctx.skip();
    writeFileSync(join(root, "src", "locked.ts"), "x\n");
    chmodSync(join(root, "src", "locked.ts"), 0);
    const result = await check([file("src/locked.ts", 1, "x")]);
    expect(result).toEqual(["The fact at line 40 of the plan: the file `src/locked.ts` cannot be read."]);
    expect(result.join("\n")).not.toContain(root);
  });

  it("follows a symbolic link that stays inside the repository", async () => {
    symlinkSync("a.ts", join(root, "src", "link.ts"));
    expect(await check([file("src/link.ts", 1, "const one")])).toEqual([]);
  });

  it("matches a file with Windows line endings", async () => {
    writeFileSync(join(root, "src", "crlf.ts"), "first\r\nsecond\r\n");
    expect(await check([file("src/crlf.ts", 2, "second")])).toEqual([]);
    expect(await check([file("src/crlf.ts", 3, "x")])).toEqual([ends(3, "src/crlf.ts")]);
  });

  it("refuses a user source without a real date", async () => {
    expect(await check([user("", 40), user("2026-02-30", 41), user("2026-11-24", 42)])).toEqual([
      "The fact at line 40 of the plan: its user source has no real date in the form YYYY-MM-DD.",
      "The fact at line 41 of the plan: its user source has no real date in the form YYYY-MM-DD.",
    ]);
  });

  it("lists one message per wrong fact, in the order of the facts", async () => {
    const result = await check([file("src/missing-zq7.ts", 1, "x", 45), file("src/a.ts", 2, "the end", 43), file("src/a.ts", 1, "const one", 44)]);
    expect(result).toEqual([
      "The fact at line 45 of the plan: the file `src/missing-zq7.ts` does not exist.",
      "The fact at line 43 of the plan: line 2 of `src/a.ts` does not hold the quoted text.",
    ]);
  });
});

describe("factProblems() bounds", () => {
  let outside = "";
  const escaped = "The fact at line 40 of the plan: its file is outside the repository.";
  const gitFolder = "The fact at line 40 of the plan: its file is inside the git folder.";

  beforeEach(() => {
    outside = mkdtempSync(join(tmpdir(), "cstack-outside-"));
    writeFileSync(join(outside, "outside.ts"), "const secret = 1;\n");
  });

  afterEach(() => {
    rmSync(outside, { recursive: true, force: true });
  });

  it("refuses an absolute path", async () => {
    const result = await check([file(join(outside, "outside.ts"), 1, "const secret")]);
    expect(result).toEqual([escaped]);
    expect(result[0]).not.toContain(outside);
    expect(result[0]).not.toContain(root);
  });

  it("refuses a path that climbs out with ..", async () => {
    const climb = relative(root, join(outside, "outside.ts"));
    expect(climb.startsWith("..")).toBe(true);
    expect(await check([file(climb, 1, "const secret")])).toEqual([escaped]);
  });

  it("refuses a symbolic link that leads outside the repository", async () => {
    symlinkSync(join(outside, "outside.ts"), join(root, "src", "out.ts"));
    const result = await check([file("src/out.ts", 1, "const secret")]);
    expect(result).toEqual([escaped]);
    expect(result[0]).not.toContain(outside);
  });

  it("refuses a symbolic link that leads into the git folder", async () => {
    mkdirSync(join(root, ".git"));
    mkdirSync(join(root, "docs"));
    writeFileSync(join(root, ".git", "config"), "[core]\n");
    symlinkSync("../.git/config", join(root, "docs", "config"));
    expect(await check([file("docs/config", 1, "[core]")])).toEqual([gitFolder]);
  });

  it("refuses a path into the git folder written in another case", async () => {
    mkdirSync(join(root, ".git"));
    writeFileSync(join(root, ".git", "config"), "[core]\n");
    const result = await check([file(".GIT/config", 1, "[core]")]);
    const missing = "The fact at line 40 of the plan: the file `.GIT/config` does not exist.";
    expect([[gitFolder], [missing]]).toContainEqual(result);
  });
});

describe("the close of the plan and the lines of Decisions", () => {
  const approved = readFileSync(new URL("../fixtures/plans/approved.md", import.meta.url), "utf8");
  const NO_ENDING = "The close needs this line to say something.";

  /** Runs the done check of the plan phase on the fixture with its Decisions replaced. Gives the messages about the lines of Decisions. */
  function decisionMessages(lines: string[]): string[] {
    const text = approved.replace("## Decisions\n\nText of decisions. Not a behaviour rule.\n", `## Decisions\n\n${lines.join("\n")}\n`);
    expect(text).not.toBe(approved);
    const plan = readPlan(text);
    const context = {
      plan,
      commits: { units: {}, invalid: [] },
      doneAt: {},
      fileOnTarget: () => ({ ref: "main", state: "exists" as const }),
      commitOnBranch: () => ({ ref: "main", state: "kept" as const }),
      reviewerReport: () => undefined,
    };
    const messages = PHASES.find((p) => p.name === "plan")!.done!(context as never);
    return messages.filter((m) => m.startsWith("The decision at line"));
  }
  const firstLine = (text: string) => text.split("\n").findIndex((l) => l === "## Decisions") + 3;
  const decisionsLine = (n: number) => firstLine(approved) + n;

  it("refuses a line that says neither which unit builds it nor that it is not a behaviour rule, and names its line", () => {
    const line = decisionsLine(0);
    expect(decisionMessages([NO_ENDING, "A second line. Not a behaviour rule."])).toEqual([
      `The decision at line ${line} of the plan says neither which unit builds it nor that it is not a behaviour rule. End the line with \`Built by Unit <n>: <the case>\` when it says how the code behaves, or with \`Not a behaviour rule.\` otherwise.`,
    ]);
  });

  it("refuses a line that names a unit that the plan does not have, and a line that names a case of another unit", () => {
    const line = decisionsLine(0);
    expect(
      decisionMessages(["The first rule. Built by Unit 9: the case 1 fails", "The second rule. Built by Unit 1: the case 3 fails", "Fine. Built by Unit 3: the case 3 fails"]),
    ).toEqual([
      `The decision at line ${line} of the plan names Unit 9, which the plan does not have. After \`Built by Unit\`, name a unit of \`## Implementation units\`.`,
      `The decision at line ${line + 1} of the plan names the case "the case 3 fails", which no \`- Test:\` line of Unit 1 names. Write the case exactly as a \`- Test:\` line of that unit names it, or add a \`- Test:\` line with that case to Unit 1.`,
    ]);
  });

  it("refuses a behaviour rule whose case no unit lists", () => {
    const line = decisionsLine(0);
    expect(decisionMessages(["A rule. Built by Unit 2: the case 2 fails", "Another. Built by Unit 1: the case 1 fails"])).toEqual([
      `The decision at line ${line} of the plan names the case "the case 2 fails", which no \`- Test:\` line of Unit 2 names. Write the case exactly as a \`- Test:\` line of that unit names it, or add a \`- Test:\` line with that case to Unit 2.`,
    ]);
  });

  it("passes a line that is not a behaviour rule and a rule whose case differs by one final full stop, and refuses only the line without an ending", () => {
    const line = decisionsLine(2);
    expect(decisionMessages(["Not code. Not a behaviour rule.", "A rule. Built by Unit 1: the case 1 fails.", NO_ENDING])).toEqual([
      `The decision at line ${line} of the plan says neither which unit builds it nor that it is not a behaviour rule. End the line with \`Built by Unit <n>: <the case>\` when it says how the code behaves, or with \`Not a behaviour rule.\` otherwise.`,
    ]);
  });
});
