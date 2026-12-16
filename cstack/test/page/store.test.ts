import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readStoredPage } from "../../src/page/store.js";

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "store-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("readStoredPage()", () => {
  it("returns the text of a page stored in a real folder", () => {
    mkdirSync(join(root, "page"));
    writeFileSync(join(root, "page", "page.md"), "# Page\n");
    expect(readStoredPage(root)).toBe("# Page\n");
  });

  it("returns undefined when the page folder is missing", () => {
    expect(readStoredPage(root)).toBeUndefined();
  });

  it("returns undefined when the page is missing", () => {
    mkdirSync(join(root, "page"));
    expect(readStoredPage(root)).toBeUndefined();
  });

  it("returns undefined when the page is a symbolic link to a file", () => {
    mkdirSync(join(root, "page"));
    writeFileSync(join(root, "real.md"), "# Page\n");
    symlinkSync(join(root, "real.md"), join(root, "page", "page.md"));
    expect(readStoredPage(root)).toBeUndefined();
  });

  it("returns undefined when the page folder is a symbolic link to a folder", () => {
    mkdirSync(join(root, "elsewhere"));
    writeFileSync(join(root, "elsewhere", "page.md"), "# Page\n");
    symlinkSync(join(root, "elsewhere"), join(root, "page"));
    expect(readStoredPage(root)).toBeUndefined();
  });
});
