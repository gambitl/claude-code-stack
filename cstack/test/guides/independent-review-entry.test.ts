import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const GUIDE = new URL("../../guides/resolve-issue/build.md", import.meta.url);

function guideText(): string {
  return readFileSync(GUIDE, "utf8");
}

const CTO = new URL("../../skills/resolve-issue/agents/cto-review.md", import.meta.url);

describe("the independent review in the build guide", () => {
  it("build.md gives the reviewer the run name, the page path and the target branch", () => {
    expect(guideText()).toContain(
      "the repository path, the branch name, the target branch, the page path, the ticket key, the tracker name, the run name and the conventions file path.",
    );
  });

  it("build.md tells the lead session to read the saved report when the message of the reviewer does not reach it", () => {
    expect(guideText()).toContain(
      "Read its report. When its message does not reach you, read its saved report with the Read tool, at the path that the refusal of `cstack next --done build --run <run name>` prints.",
    );
  });

  it("build.md holds the launcher sentence and the submit command for an agent other than Claude", () => {
    const text = guideText();
    expect(text).toContain(
      "Any other agent name is started only through a launcher that the harness offers for that exact agent, such as an Orca worker.",
    );
    expect(text).toContain("Give it the text of `agents/pr-reviewer.md` in the skill folder, without its header, as its task.");
    expect(text).toContain(
      "Tell it in its task to end by piping its report into `cstack report submit independent-review --run <run name>`, in a shell call with the longest time limit it has.",
    );
  });

  it("build.md checks the settings file on the branch before the review", () => {
    const text = guideText();
    expect(text).toContain("`git diff --name-only <target branch> -- .cstack/settings.json`");
    expect(text).toContain("`git status --porcelain -- .cstack/settings.json`");
    expect(text.indexOf("## Check the settings")).toBeLessThan(text.indexOf("## The independent review"));
  });

  it("build.md says that the close needs a passing run of the reviewer and no waiting stop", () => {
    expect(guideText()).toContain(
      "It refuses while the newest report of the independent reviewer holds no passing run of the whole test suite on the current code. It also refuses while a stop waits for an answer.",
    );
  });

  it("build.md launches the CTO advisor at the moment after-build and never gives it send-back", () => {
    const text = guideText();
    expect(text).toContain("`resolve-issue:cto-review`, with the moment `after-build`");
    expect(text).toContain("The advisor never gives `send-back` after the build.");
  });

  it("build.md keeps a question for a person outside the run out of the pull request", () => {
    expect(guideText()).toContain("It never goes into the text of the pull request.");
  });

  it("build.md names no plan file, executor or implementer", () => {
    const text = guideText();
    for (const word of ["plan file", "docs/plans", "executor", "implementer"]) expect(text, word).not.toContain(word);
  });
});

describe("the reading after the build in the prompt of the CTO advisor", () => {
  it("cto-review.md checks that the code follows the answer to a stop of the moment", () => {
    expect(readFileSync(CTO, "utf8")).toContain(
      "When the run state already holds the answer to a stop of this moment, check that the code now follows that answer.",
    );
  });
});
