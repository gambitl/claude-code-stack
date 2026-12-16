import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const guide = () => readFileSync(new URL("../../guides/resolve-issue/deliver.md", import.meta.url), "utf8");

/** The text of a section: from its heading to the next heading of the same level. */
function section(text: string, heading: string): string {
  const start = text.indexOf(`\n### ${heading}\n`);
  expect(start, `no section "${heading}"`).toBeGreaterThanOrEqual(0);
  const rest = text.slice(start + 1);
  const next = rest.slice(3).search(/\n##+ /);
  return next < 0 ? rest : rest.slice(0, next + 3);
}

describe("deliver guide: the old tests", () => {
  it("the part on exit codes 4 and 5 says to name the marker and the files that are not back", () => {
    const part = section(guide(), "Exit codes 4 and 5");
    expect(part).toContain("When the reason says that test files are not back, name the marker folder and those files.");
  });
});

describe("deliver guide: the commit subjects", () => {
  it("the part Exit code 1 sends a refused commit subject to a question to the user", () => {
    const part = section(guide(), "Exit code 1");
    expect(part).toContain(
      "A reason about commit subjects that do not match `commitSubjectPattern` leads to a question to the user that lists those commits, because only the user may rewrite them.",
    );
    expect(part).toContain(
      "A stop that still waits for an answer leads to a question to the user, as at the verdict `stop` of `cstack guide check`. A reason about commit subjects",
    );
  });
});

describe("deliver guide: the new tests", () => {
  it("the part Exit code 1 says what to do when the new and changed tests prove no change", () => {
    const part = section(guide(), "Exit code 1");
    for (const sentence of [
      "A reason can say that the new and changed tests prove no change, because none of their cases fails on the old code or because the branch adds or changes no test file.",
      "Write or fix a test that fails without the code of the branch, in a fix commit, and run `cstack publish --run <run name>` again.",
      "When the ticket adds no new behaviour, such as a refactoring or a change of documentation, record it instead with `cstack report submit no-new-behaviour --run <run name>`, with the reason on standard input.",
      "The summary and the pull request show this reason.",
    ])
      expect(part).toContain(sentence);
  });

  it("the part Exit code 1 no longer asks for a late Changes test line or a blocking question about an old test, and still sends a refused commit subject to a question to the user", () => {
    const part = section(guide(), "Exit code 1");
    expect(part).not.toContain("an old test case fails on the new code");
    expect(part).not.toContain("When the plan does not declare the case at all");
    expect(part).not.toContain("- Changes test:");
    expect(part).not.toContain("## Implementation units");
    expect(part).not.toContain("No new behaviour: <the reason>");
    expect(part).not.toContain("has no commit with its trailer");
    expect(part).toContain(
      "A reason about commit subjects that do not match `commitSubjectPattern` leads to a question to the user that lists those commits, because only the user may rewrite them.",
    );
  });

  it("the part on exit codes 4 and 5 says what to do when the section of the checks is out of date", () => {
    const part = section(guide(), "Exit codes 4 and 5");
    expect(part).toContain(
      "When the reason says that the section of the checks in the pull request is out of date, the push is done and the pull request is open.",
    );
    expect(part).toContain("Run `cstack publish --run <run name>` once more.");
    expect(part).toContain("When it fails again, tell the user that the section is out of date.");
  });
});

describe("deliver guide: every cause of code 5", () => {
  const SENTENCE_1 =
    "It can be a push, a forge call, a git command that reads `HEAD` or updates the branch, a git command of a check, or a git command after the integration and end-to-end tests.";
  const SENTENCE_2 = "It can also be a test file that could not run in a check, or test files that are not back after a check.";
  const SENTENCE_3 = "After a push, it can also be a section of the checks in the pull request that could not be updated, or a waiting comment that could not be posted.";

  it("the part on exit codes 4 and 5 lists the same causes of code 5 as the manifest", async () => {
    const part = section(guide(), "Exit codes 4 and 5");
    expect(part).toContain(`Exit code \`5\` means that a tool that \`cstack publish\` ran failed. ${SENTENCE_1}`);
    expect(part).toContain(SENTENCE_2);
    expect(part).toContain(SENTENCE_3);
    const { COMMANDS } = await import("../../src/manifest.js");
    const entry = (COMMANDS as { usage: string; exitCodes: Record<number, string> }[]).find((c) => c.usage.startsWith("cstack publish "));
    expect(entry, "no entry for cstack publish").toBeDefined();
    const text = entry!.exitCodes[5];
    expect(text).toContain(SENTENCE_1);
    expect(text).toContain(SENTENCE_2);
    expect(text).toContain(SENTENCE_3);
  });

  it("the part on exit codes 4 and 5 says to run cstack publish once more when git could not read HEAD after the push", () => {
    const part = section(guide(), "Exit codes 4 and 5");
    expect(part).toContain(
      "When the reason says that git could not read `HEAD` after the push, the push is done and the pull request is open. Run `cstack publish --run <run name>` once more. When it fails again, tell the user the problem.",
    );
  });
});

describe("deliver guide: a git command that runs out of time", () => {
  it("the part on exit codes 4 and 5 says to run cstack publish once more when a git command did not end within its time limit", () => {
    const part = section(guide(), "Exit codes 4 and 5");
    expect(part).toContain(
      "When the reason says that a git command did not end within its time limit, cstack stopped that command. When every file is back, run `cstack publish --run <run name>` once more. When it stops again, tell the user which git command it was.",
    );
  });
});
