import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const GUIDE = new URL("../../guides/resolve-issue/build.md", import.meta.url);

function guideText(): string {
  return readFileSync(GUIDE, "utf8");
}

const DELIVER = new URL("../../guides/resolve-issue/deliver.md", import.meta.url);
const CTO = new URL("../../skills/resolve-issue/agents/cto-review.md", import.meta.url);

describe("the independent review in the build guide", () => {
  it("build.md gives the reviewer the run name, the page path and the target branch", () => {
    expect(guideText()).toContain(
      "the repository path, the branch name, the target branch, the page path, the ticket key, the tracker name, the run name and the conventions file path.",
    );
  });

  it("build.md holds the launcher sentence and the submit command for an agent other than Claude", () => {
    const text = guideText();
    expect(text).toContain(
      "Any other agent name is started only through a launcher that the harness offers for that exact agent, such as an Orca worker.",
    );
    expect(text).toContain(
      "In Orca, that launcher is `orca orchestration worker-start` with `--agent` set to the agent of the `review` setting.",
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

  it("build.md launches the CTO advisor at the moment after-build and never gives it send-back", () => {
    const text = guideText();
    expect(text).toContain("`resolve-issue:cto-review`, with the moment `after-build`");
    expect(text).toContain("The advisor never gives `send-back` after the build.");
  });

  it("build.md leaves the rule that a question stays out of the pull request to deliver.md", () => {
    expect(readFileSync(DELIVER, "utf8")).toContain("It never goes into the body.");
  });

  it("build.md leaves the record of the answer to SKILL.md", () => {
    expect(guideText()).not.toContain("cstack report submit answer");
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
