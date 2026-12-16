import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const template = readFileSync(
  new URL("../../skills/resolve-issue/templates/plan.md", import.meta.url),
  "utf8",
);
const understand = readFileSync(new URL("../../guides/resolve-issue/understand.md", import.meta.url), "utf8");
const move = understand.slice(understand.indexOf("## Start the work"), understand.indexOf("## Explore the code"));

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

describe("the Branch line of the plan template", () => {
  it("names git rev-list and not cstack wave", () => {
    const line = template.split("\n").find((l) => l.startsWith("Branch:"))!;
    expect(line).toContain("git rev-list --count <target branch>..HEAD");
    expect(line).not.toContain("cstack wave");
    expect(line).toMatch(/^Branch:\s*<.*>/);
  });

  it("leaves out the default branch", () => {
    const line = template.split("\n").find((l) => l.startsWith("Branch:"))!;
    expect(line).toContain("neither the target branch nor the default branch");
  });
});
