import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const deliver = readFileSync(new URL("../../guides/resolve-issue/deliver.md", import.meta.url), "utf8");

const section = (text: string, from: string, to: string) =>
  text.slice(text.indexOf(from), text.indexOf(to));
const documentation = section(deliver, "## Write the documentation", "## The retrospective");
const exitZero = section(deliver, "### Exit code 0", "### Exit code 6");

const comment = `cstack tracker comment '<key>' --body-file <file> --tracker <name>`;

describe("the tracker writes of the deliver guide", () => {
  it("posts the comment with cstack, and falls back to the own connection at exit code 4", () => {
    expect(documentation).toContain(comment);
    expect(documentation).toContain("exit code `4`");
    expect(documentation).toContain("own connection");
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

describe("the move to in review in the deliver guide", () => {
  it("uses cstack tracker move in step 1 of exit code 0", () => {
    const step1 = exitZero.split("\n").find((l) => l.startsWith("1."))!;
    expect(step1).toContain(`cstack tracker move '<key>' --to "in review" --tracker <name>`);
    expect(exitZero).toContain("exit code `4`");
    expect(exitZero).toContain("own connection");
    expect(exitZero).toMatch(/never create (a|the) label/i);
  });
});
