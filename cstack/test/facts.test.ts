import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { factProblems, readFactLine, readSource, type Fact } from "../src/facts.js";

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

function file(path: string, line: number, quote: string, planLine = 40): Fact {
  return { line: planLine, text: "a fact", source: { kind: "file", path, line, quote } };
}

function user(date: string, planLine: number): Fact {
  return { line: planLine, text: "a fact", source: { kind: "user", date } };
}

async function check(facts: Fact[], place: "plan" | "page" = "plan"): Promise<string[]> {
  return factProblems(root, facts, place);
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


describe("the page and the ticket as places and sources", () => {
  it("names the page in the message when the place is the page", async () => {
    expect(await check([file("src/a.ts", 2, "the end")], "page")).toEqual([
      "The fact at line 40 of the page: line 2 of `src/a.ts` does not hold the quoted text.",
    ]);
  });

  it("passes a ticket source", async () => {
    expect(await check([{ line: 40, text: "a fact", source: { kind: "ticket", key: "#245" } }])).toEqual([]);
  });

  it("reads a ticket source with its key", () => {
    expect(readSource("the ticket #245")).toEqual({ kind: "ticket", key: "#245" });
    expect(readSource("the ticket ABC-12")).toEqual({ kind: "ticket", key: "ABC-12" });
  });

  it("refuses a ticket source without a key or with a key that has spaces", () => {
    const message = "A ticket source is `Source: the ticket <key>`, with a key without spaces.";
    expect(readSource("the ticket")).toBe(message);
    expect(readSource("the ticket a b")).toBe(message);
  });

  it("refuses a fact line without a source", () => {
    expect(readFactLine("- a fact with nothing")).toBe("The fact has no ` Source: `. A fact line is `- <the fact> Source: <the source>`.");
  });
});
