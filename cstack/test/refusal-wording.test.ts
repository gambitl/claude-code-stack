import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = join(import.meta.dirname, "..", "src");

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith(".ts") ? [join(dir, e.name)] : []));
}

/** The text of every double-quoted string and template literal of a file. A template keeps its `${}` parts as written. Whole-line comments are left out. */
function literals(file: string): string[] {
  const code = readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("//"))
    .join("\n");
  return [...code.matchAll(/`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\\n])*"/g)].map((m) => m[0].slice(1, -1));
}

describe("the wording of the refusals", () => {
  const all = files(src).flatMap((f) => literals(f).map((text) => ({ f, text })));

  it("never tells anyone to create a label without saying that the agent must not", () => {
    const labelMessages = all.filter((l) => l.text.includes("label create"));
    expect(labelMessages.length).toBeGreaterThanOrEqual(2);
    for (const l of labelMessages) expect(l.text).toContain("Never create a label yourself");
  });

  it("keeps the messages of cstack tracker generic", () => {
    const tracker = all.filter((l) => /[\\/]tracker[\\/]/.test(l.f) || /[\\/]commands[\\/]tracker-[^\\/]*\.ts$/.test(l.f));
    expect(tracker.length).toBeGreaterThan(50);
    for (const l of tracker) expect(l.text, l.f).not.toMatch(/\b(retrospective|stop|phase)\b/i);
  });
});
