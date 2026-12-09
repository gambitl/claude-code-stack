import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const guide = () => readFileSync(new URL("../../guides/resolve-issue/publish.md", import.meta.url), "utf8");

/** The text of a section: from its heading to the next heading of the same level. */
function section(text: string, heading: string): string {
  const start = text.indexOf(`\n## ${heading}\n`);
  expect(start, `no section "${heading}"`).toBeGreaterThanOrEqual(0);
  const rest = text.slice(start + 1);
  const next = rest.slice(3).search(/\n## /);
  return next < 0 ? rest : rest.slice(0, next + 3);
}

const LATE_CASE = [
  "A reason can say that an old test case fails on the new code.",
  "When the plan declares the case only after its approval, the reason says that this is a blocking question for the user.",
  "Add the question under `## Blocking questions`, as `after-build-questions.md` says, and copy into it the words of the case that the reason prints.",
  'Offer "Yes" as the first answer, because the case counts only when the answer starts with that word.',
  "Commit the plan file, then return a needs-decision report that gives the question word for word.",
  "When the user answers no, remove the late `- Changes test:` line, and change the code or the test until the old test passes.",
];

const UNDECLARED_CASE = [
  "When the plan does not declare the case at all, decide whether the change of behaviour is on purpose.",
  "When it is, add a `- Changes test:` line for the case to its unit, put the test file on the `- Files:` line of that unit, and add the blocking question as above.",
  "When it is not, change the code or the test in a fix commit until the old test passes.",
];

describe("publish guide: the old tests", () => {
  it("the part Exit code 1 says how to turn a case declared after the approval into a blocking question", () => {
    const part = section(guide(), "Exit code 1");
    for (const sentence of LATE_CASE) expect(part).toContain(sentence);
  });

  it("the part Exit code 1 says what to do with a failing case that the plan does not declare", () => {
    const part = section(guide(), "Exit code 1");
    for (const sentence of UNDECLARED_CASE) expect(part).toContain(sentence);
  });

  it("the part on exit codes 4 and 5 says to name the marker and the files that are not back", () => {
    const part = section(guide(), "Exit codes 4 and 5");
    expect(part).toContain("When the reason says that test files are not back, name the marker folder and those files in the failed report.");
  });

  it("step 4 of Exit code 0 asks to copy the lines of the check into the published report", () => {
    const step = section(guide(), "Exit code 0")
      .split("\n")
      .find((line) => line.startsWith("4. Submit the report"));
    expect(step, "no step 4 in Exit code 0").toBeDefined();
    expect(step).toContain("The report gives the pull request link and the state of the checks, because the main conversation passes them on.");
    expect(step).toContain(
      "It also gives the lines that `cstack publish` printed about the check of the old tests, as they are, in a code block that opens with three backticks and the word `text`.",
    );
    expect(step).toContain("These lines start with `publish: old test`.");
  });
});

describe("publish guide: the commit subjects", () => {
  it("the part Exit code 1 sends a refused commit subject to a needs-decision report", () => {
    const part = section(guide(), "Exit code 1");
    expect(part).toContain(
      "A reason about commit subjects that do not match `commitSubjectPattern` leads to a needs-decision report that lists those commits, because only the user may rewrite them.",
    );
    expect(part).toContain(
      "A blocking question that is still open leads to a needs-decision report that lists it. A reason about commit subjects",
    );
  });
});
