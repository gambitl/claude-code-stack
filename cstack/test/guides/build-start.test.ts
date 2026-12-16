import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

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
