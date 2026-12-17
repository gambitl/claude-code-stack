import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { claudeFileTracker } from "../../src/tracker/claude-file.js";

const guide = readFileSync(fileURLToPath(new URL("../../guides/resolve-issue/understand.md", import.meta.url)), "utf8");
const examplePath = fileURLToPath(new URL("../../skills/resolve-issue/templates/tracker-file.json", import.meta.url));

describe("the understand guide reads the ticket with cstack tracker read", () => {
  it("names the command, and leaves exit code 4, the example file and --from-file to the message", () => {
    const paragraph = guide.split("\n\n").find((p) => p.includes("cstack tracker read '<key>' --tracker <name>"));
    expect(paragraph, "no paragraph names the read command").toBeDefined();
    expect(paragraph).not.toContain("`4`");
    expect(paragraph).not.toContain("templates/tracker-file.json");
    expect(paragraph).not.toContain("--from-file");
  });

  it("names the key forms of each tracker in the paragraph of the read command", () => {
    const paragraph = guide.split("\n\n").find((p) => p.includes("cstack tracker read '<key>' --tracker <name>"));
    expect(paragraph).toContain("`'#12'`");
    expect(paragraph).toContain("`12`");
    expect(paragraph).toContain("the issue link");
    expect(paragraph).toContain("`ABC-12`");
  });

  it("says in the next paragraph that the answer holds only some fields", () => {
    const paragraphs = guide.split("\n\n");
    const index = paragraphs.findIndex((p) => p.includes("cstack tracker read '<key>' --tracker <name>"));
    expect(paragraphs[index + 1]).toContain("holds only the key, title, body, link, state and blockers");
    expect(paragraphs[index + 1]).toContain("tracker's own tool");
  });

  it("ships an example file that the file reader of cstack reads back", async () => {
    const example = JSON.parse(readFileSync(examplePath, "utf8"));
    expect(Object.keys(example).sort()).toEqual(["format", "tickets", "tracker"]);
    expect(example.format).toBe("cstack-tracker/1");
    const warnings: string[] = [];
    const tracker = claudeFileTracker(examplePath, "github", (m) => warnings.push(m));
    const ticket = await tracker.readTicket(example.tickets[0].key);
    expect(ticket.title).toBe(example.tickets[0].title);
    expect(warnings).toEqual([]);
  });
});

describe("the end line of the phase", () => {
  it("closes the phase with the run name and names no plan file", () => {
    expect(guide).toContain("Run `cstack next --done understand --run <run name>`.");
    expect(guide).not.toContain("--plan");
  });
});
