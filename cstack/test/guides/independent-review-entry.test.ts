import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readSteps } from "../../src/guide-steps.js";

const GUIDE = new URL("../../guides/resolve-issue/independent-review.md", import.meta.url);

function guideText(): string {
  return readFileSync(GUIDE, "utf8");
}

describe("the entry of the independent review", () => {
  it("independent-review.md gives the fixed first line of the entry", () => {
    const text = guideText();
    expect(text).toContain("The first line of the entry starts with `Independent review:`, word for word.");
    expect(text).toContain(
      "When the reviewer changed nothing and raised no judgment call, that first line is `Independent review: none`.",
    );
    expect(text).toContain(
      "`cstack next --done independent-review` refuses to close the phase while the \"Review log\" has no line that starts with `Independent review:`.",
    );
  });

  it("the block of mandatory steps writes the entry between the reviewer and the close", () => {
    const result = readSteps(guideText(), "independent-review.md");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const kinds = result.steps.map((step) =>
      step.kind === "command" ? [step.kind, step.command] : step.kind === "helper" ? [step.kind, step.helper] : [step.kind, step.action],
    );
    expect(kinds).toEqual([
      ["action", "check-the-settings-file"],
      ["helper", "resolve-issue:pr-reviewer"],
      ["action", "write-independent-review-entry"],
      ["command", "cstack next --done independent-review --plan <plan file>"],
    ]);
  });

  it("independent-review.md tells the executor to read the saved report when the message of the reviewer does not reach it", () => {
    expect(guideText()).toContain(
      "1. Read its report. When its message does not reach you, read its saved report with the Read tool, at the path that the refusal of `cstack next --done independent-review --plan <plan file>` prints.",
    );
  });

  it("independent-review.md gives the submit command to a reviewer that is not Claude", () => {
    expect(guideText()).toContain(
      "A reviewer that is not Claude does not read the prompt of `resolve-issue:pr-reviewer`. Tell it in its task to end by piping its report into `cstack report submit independent-review --plan <plan file>`, in a shell call with the longest time limit it has.",
    );
  });

  it("independent-review.md no longer runs the tests again after the review, and numbers the steps of the entry from 2", () => {
    const text = guideText();
    expect(text).not.toContain("If it changed code, run the commands of the `testCommands` setting again.");
    expect(text).toContain("2. Write its entry into the \"Review log\".");
    expect(text).toContain("3. When the reviewer changed nothing");
  });

  it("independent-review.md says that the close needs a passing run of the reviewer on the current code", () => {
    expect(guideText()).toContain(
      "It also refuses until the newest saved report of the reviewer holds a passing run of the whole test suite. A run counts only when no file other than the plan file changed since its commit. When the settings have no `testCommands`, the saved report alone is enough. When the run failed, fix the cause, commit the fix, and submit the report of the reviewer again with `cstack report submit independent-review --plan <plan file>`.",
    );
  });
});
