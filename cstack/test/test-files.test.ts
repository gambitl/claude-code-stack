import { describe, expect, it } from "vitest";

describe("shared test helpers", () => {
  it("isTestFile tells a test file from a code file", async () => {
    const { isTestFile } = await import("../src/test-files.js");
    expect(isTestFile("Src/Odd.TEST.ts")).toBe(true);
    expect(isTestFile("Src/Odd.ts")).toBe(false);
    expect(isTestFile("cstack/TEST/deep/a.ts")).toBe(true);
    expect(isTestFile("a_test.go")).toBe(true);
    expect(isTestFile("test_a.py")).toBe(true);
    expect(isTestFile("src/a.ts")).toBe(false);
  });

  it("caseName writes a case name as JSON and escapes C1 control characters", async () => {
    const { caseName } = await import("../src/test-files.js");
    expect(caseName('a "b"')).toBe('"a \\"b\\""');
    expect(caseName("x\u0085y")).toBe('"x\\u0085y"');
  });

  it("caseTitle gives the part of a case name after its last separator", async () => {
    const { caseTitle } = await import("../src/test-files.js");
    expect(caseTitle("file > group > the case")).toBe("the case");
    expect(caseTitle("plain")).toBe("plain");
  });
});
