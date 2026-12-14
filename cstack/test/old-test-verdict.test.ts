import { describe, expect, it } from "vitest";
import type { TestCase } from "../src/junit-report.js";

async function load() {
  return await import("../src/publish/old-test-verdict.js");
}

const c = (name: string, outcome: TestCase["outcome"]): TestCase => ({ name, outcome });

describe("compareRuns", () => {
  it("a case that fails and then passes is unstable", async () => {
    const { compareRuns } = await load();
    const result = compareRuns([c("a", "failed"), c("b", "error"), c("ok", "passed")], [c("a", "passed"), c("b", "passed"), c("ok", "passed")]);
    expect(result.unstable).toEqual(["a", "b"]);
    expect(result.failedTwice).toEqual([]);
  });

  it("a case that fails and then fails again, ends with an error, is skipped or is missing has failed twice", async () => {
    const { compareRuns } = await load();
    const first = [c("f", "failed"), c("e", "failed"), c("s", "error"), c("m", "failed"), c("p", "passed"), c("fine", "failed")];
    const second = [c("f", "failed"), c("e", "error"), c("s", "skipped"), c("p", "failed"), c("fine", "passed")];
    const result = compareRuns(first, second);
    expect(result.failedTwice).toEqual(["f", "e", "s", "m"]);
    expect(result.unstable).toEqual(["fine"]);
  });
});
