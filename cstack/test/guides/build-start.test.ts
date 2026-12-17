import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const understand = readFileSync(new URL("../../guides/resolve-issue/understand.md", import.meta.url), "utf8");
const move = understand.slice(understand.indexOf("## Start the work"), understand.indexOf("## Explore the code"));

describe("the Start work section of the understand guide", () => {
  it("moves the ticket with cstack tracker move", () => {
    expect(move).toContain(`cstack tracker move '<key>' --to "in progress" --tracker <name>`);
  });

  it("keeps the rule about a missing label and describes no refusal of cstack", () => {
    expect(move).toMatch(/never create (a|the) label/i);
    expect(move).not.toMatch(/exit code/i);
    expect(move).not.toContain("own connection");
  });
});
