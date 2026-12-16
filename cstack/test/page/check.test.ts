import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { pageFactProblems } from "../../src/page/check.js";
import { readPage } from "../../src/page/read.js";

let root: string;
afterEach(() => rmSync(root, { recursive: true, force: true }));

function pageWith(quote: string) {
  root = mkdtempSync(join(tmpdir(), "page-check-"));
  mkdirSync(join(root, "src"));
  writeFileSync(join(root, "src", "a.txt"), "first\nsecond line\nthird\n");
  const fact = `- A fact. Source: \`src/a.txt\`, line 2: "${quote}"`;
  return readPage(["## Sourced facts", fact, "## Decisions taken alone", "none", "## Pull request", "not yet"].join("\n"));
}

describe("pageFactProblems()", () => {
  it("names the page when the quoted text is not on its line", () => {
    const page = pageWith("missing words");
    expect(pageFactProblems(root, page)).toEqual([
      "The fact at line 2 of the page: line 2 of `src/a.txt` does not hold the quoted text.",
    ]);
  });

  it("gives no problem when the quote is on its line", () => {
    const page = pageWith("second");
    expect(pageFactProblems(root, page)).toEqual([]);
  });
});
