import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const deliver = readFileSync(new URL("../../guides/resolve-issue/deliver.md", import.meta.url), "utf8");

const section = (text: string, from: string, to: string) =>
  text.slice(text.indexOf(from), text.indexOf(to));
const documentation = section(deliver, "## Write the documentation", "## The retrospective");
const publish = section(deliver, "## Publish", "## Report the end of the run");
const afterPush = section(deliver, "When it exits with 0, the checks are green", "## Report the end of the run");

const comment = `cstack tracker comment '<key>' --body-file <file> --tracker <name>`;

describe("the tracker writes of the deliver guide", () => {
  it("posts the comment with cstack", () => {
    expect(documentation).toContain(comment);
  });

  it("adds a comment to the ticket and one to each dependent ticket", () => {
    expect(documentation).toContain("First, add one comment to the ticket.");
    expect(documentation).toContain("For every ticket that depends on this one, add a comment that helps it start well.");
  });

  it("uses a waiting comment with the link of the pull request", () => {
    expect(documentation).toContain("write `{pull-request}` where the link goes and add `--after-publish` to its call");
  });

  it("no longer says the writes go through direct connections", () => {
    expect(deliver).not.toContain("through their direct connections");
  });
});

describe("the part Publish of the deliver guide", () => {
  it("says to do what the message says, and when the phase is done", () => {
    expect(publish).toContain("When it refuses or fails, do what its message says.");
    expect(publish).toContain("When it exits with 0, the checks are green and the deliver phase is done.");
  });

  it("holds no part per exit code", () => {
    expect(deliver).not.toMatch(/^### Exit code/m);
  });
});

describe("the move to in review in the deliver guide", () => {
  it("uses cstack tracker move in step 1 after the push", () => {
    const step1 = afterPush.split("\n").find((l) => l.startsWith("1."))!;
    expect(step1).toContain(`cstack tracker move '<key>' --to "in review" --tracker <name>`);
  });
});
