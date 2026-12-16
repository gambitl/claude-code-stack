import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const build = readFileSync(new URL("../../guides/resolve-issue/build.md", import.meta.url), "utf8");
const template = readFileSync(
  new URL("../../skills/resolve-issue/templates/plan.md", import.meta.url),
  "utf8",
);
const understand = readFileSync(new URL("../../guides/resolve-issue/understand.md", import.meta.url), "utf8");
const move = understand.slice(understand.indexOf("## Start the work"), understand.indexOf("## Explore the code"));
const start = build.slice(build.indexOf("## Start"), build.indexOf("## Build the units"));

describe("the Start work section of the understand guide", () => {
  it("moves the ticket with cstack tracker move", () => {
    expect(move).toContain(`cstack tracker move '<key>' --to "in progress" --tracker <name>`);
  });

  it("explains the refused state name, the missing label and exit code 4", () => {
    expect(move).toContain("exit code `4`");
    expect(move).toContain("own connection");
    expect(move).toMatch(/never create (a|the) label/i);
  });
});

describe("the Start section of the build guide", () => {
  it("keeps the current branch when git rev-list shows no commit that the target branch lacks", () => {
    expect(start).toContain("git rev-list --count <target branch>..HEAD");
    expect(start).not.toContain("cstack wave");
  });

  it("has a Branch line in the plan template that names git rev-list and not cstack wave", () => {
    const line = template.split("\n").find((l) => l.startsWith("Branch:"))!;
    expect(line).toContain("git rev-list --count <target branch>..HEAD");
    expect(line).not.toContain("cstack wave");
    expect(line).toMatch(/^Branch:\s*<.*>/);
  });

  it("keeps another branch only when it is not the default branch either", () => {
    const sentence = start.split(/(?<=[.!?])\s+/).find((s) => s.includes("git rev-list --count <target branch>..HEAD"));
    expect(sentence, "no sentence of the Start section names git rev-list").toBeDefined();
    expect(sentence).toContain("neither the target branch nor the default branch");
  });

  it("has a Branch line in the plan template that leaves out the default branch", () => {
    const line = template.split("\n").find((l) => l.startsWith("Branch:"))!;
    expect(line).toContain("neither the target branch nor the default branch");
  });
});
