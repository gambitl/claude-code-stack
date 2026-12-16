// WHY: a session that is not an Orca worker asks each stop of the check phase with the
// harness's question tool. An Orca worker sends its stops to the coordinator instead, because
// Orca's preamble forbids local question prompts, and the coordinator asks the user with its own tool.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function read(name: string): string {
  return readFileSync(new URL(`../../guides/resolve-issue/${name}`, import.meta.url), "utf8");
}

function section(text: string, heading: string): string {
  const start = text.indexOf(`\n## ${heading}\n`);
  expect(start, `no section "${heading}"`).toBeGreaterThanOrEqual(0);
  const rest = text.slice(start + 1);
  const next = rest.slice(3).search(/\n## /);
  return next < 0 ? rest : rest.slice(0, next + 3);
}

const LIMITS = [
  "In Claude Code, one call of the tool holds at most 4 questions, each with 2 to 4 options and a header of at most 12 characters.",
  "When you have more questions than one call holds, split them over several calls.",
  "The user can always give their own answer instead of an option.",
];

function toolSentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).filter((s) => s.includes("question tool"));
}

function expectOnlyOutsideOrcaWorkers(text: string): void {
  const sentences = toolSentences(text);
  const bad = sentences.filter(
    (s) =>
      !s.includes("is not an Orca worker") &&
      !s.includes("never with the harness's question tool") &&
      !s.includes("has no question tool"),
  );
  expect(
    sentences.some((s) => s.includes("is not an Orca worker")),
    "no sentence limits the question tool to a session that is not an Orca worker",
  ).toBe(true);
  expect(bad, `sentences that break the rule:\n${bad.join("\n")}`).toEqual([]);
}

describe("the question tool in check.md", () => {
  const stop = () => section(read("check.md"), "Verdict `stop`");

  it("asks the decision with the question tool when the session is not an Orca worker", () => {
    const s = stop();
    for (const t of [
      "When this session is not an Orca worker, ask it with the harness's question tool.",
      "Put the option that you recommend first, and say that you recommend it.",
      "Write the question and its options in the conversation language.",
    ]) expect(s).toContain(t);
  });

  it("explains a doubt, then asks the decision again", () => {
    expect(stop()).toContain(
      "When an answer raises a doubt, explain the doubt in a few sentences, then ask that decision again in the same way.",
    );
  });

  it("never takes a closed dialog for an answer", () => {
    const s = stop();
    expect(s).toContain("A dialog that the user closes without an answer is never an answer.");
    expect(s).toContain("Read their next message as a reply in plain chat.");
  });

  it("asks in plain chat when the harness has no question tool", () => {
    expect(stop()).toContain("When the harness has no question tool, wait for the user's reply in plain chat.");
  });

  it("names the limits of the tool in Claude Code and splits the questions over several calls", () => {
    const s = stop();
    for (const t of LIMITS) expect(s).toContain(t);
  });

  it("records the answer with cstack report submit answer", () => {
    expect(stop()).toContain("Record the answer with `cstack report submit answer --run <run name>`");
  });

  it("tells only a session that is not an Orca worker to ask with the question tool", () => {
    expectOnlyOutsideOrcaWorkers(read("check.md"));
  });
});
