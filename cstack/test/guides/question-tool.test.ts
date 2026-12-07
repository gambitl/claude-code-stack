// WHY: a session that is not an Orca worker asks each decision of the question round with the
// harness's question tool. An Orca worker sends its questions to the coordinator instead, because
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

/** The part of a guide between the line that starts with `from` and the next line that starts with `to`. */
function between(text: string, from: string, to: string): string {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.startsWith(from));
  expect(start, `no line starts with "${from}"`).toBeGreaterThanOrEqual(0);
  const end = lines.findIndex((l, i) => i > start && l.startsWith(to));
  expect(end, `no line after "${from}" starts with "${to}"`).toBeGreaterThan(start);
  return lines.slice(start, end).join("\n");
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

describe("the question tool in questions.md", () => {
  const ask = () => section(read("questions.md"), "Ask once");

  it("asks each decision with the question tool when the session is not an Orca worker", () => {
    const s = ask();
    for (const t of [
      "Then, when this session is not an Orca worker, ask each decision with the harness's question tool.",
      "Ask one question for each decision.",
      "Put the option that you recommend first, and say that you recommend it.",
      "Write each question and its options in the conversation language.",
    ]) expect(s).toContain(t);
    expect(s).not.toContain("exactly as the advisor returned it. Then wait.");
  });

  it("asks each item that it will do unless the user says no as a question of its own", () => {
    const s = ask();
    for (const t of [
      `A decision is a point that needs the user's answer before the plan, or an item under "I will do this unless you say no".`,
      `An item under "I will do this unless you say no" counts as accepted when the user picks the option that you recommend.`,
      "In plain chat, it counts as answered when the reply does not object to it.",
      `Write "accepted by default" next to it in the plan file.`,
    ]) expect(s).toContain(t);
    expect(s).not.toContain(`An item under "I will do this unless you say no" counts as answered`);
  });

  it("forbids a second list of the questions in text but not the questions of the tool", () => {
    const s = ask();
    expect(s).toContain("Do not list the questions again in text, before or after the short version.");
    expect(s).toContain("The questions of the tool do not count as such a list.");
    expect(s).not.toContain("Do not list the questions again, before or after it.");
  });

  it("explains a doubt, then asks the decision again", () => {
    expect(ask()).toContain(
      "When an answer raises a doubt, explain the doubt in a few sentences, then ask that decision again in the same way.",
    );
  });

  it("never takes a closed dialog for an answer", () => {
    const s = ask();
    expect(s).toContain("A dialog that the user closes without an answer is never an answer.");
    expect(s).toContain("Read their next message as a reply in plain chat.");
  });

  it("asks in plain chat when the harness has no question tool", () => {
    expect(ask()).toContain("When the harness has no question tool, wait for the user's reply in plain chat.");
  });

  it("names the limits of the tool in Claude Code and splits the questions over several calls", () => {
    const s = ask();
    for (const t of LIMITS) expect(s).toContain(t);
  });

  it("tells only a session that is not an Orca worker to ask with the question tool", () => {
    expectOnlyOutsideOrcaWorkers(read("questions.md"));
  });
});

describe("the question tool in plan.md", () => {
  const gate = () => section(read("plan.md"), "The approval gate");

  it("asks for approval with the question tool when the session is not an Orca worker", () => {
    const s = gate();
    expect(s).toContain(
      "When this session is not an Orca worker, ask for approval with the harness's question tool, after the digest.",
    );
    expect(s).not.toContain("Ask for approval with the harness's question tool, or in plain chat.");
  });

  it("gives each declared change of an existing test its own question before the approval question", () => {
    const s = gate();
    expect(s).toContain(
      "Give each `- Changes test:` line its own question before the approval question, with the option that accepts the change first.",
    );
    expect(s).toContain("Put the approval question last, with the option that approves first.");
  });

  it("counts only the option that approves, with every declared change accepted", () => {
    const s = gate();
    for (const t of [
      "Only that option counts as approval, and only when the user also accepts every declared change of an existing test.",
      "When the user refuses a change, change the plan, then ask the gate again.",
      "When the user gives their own answer, answer it, then ask the gate again.",
    ]) expect(s).toContain(t);
  });

  it("keeps explicit approval in plain chat and never takes a closed dialog for an approval", () => {
    const s = gate();
    for (const t of [
      "When the harness has no question tool, ask in plain chat.",
      `In plain chat, accept explicit approval only, such as "go", "ok", "approved", "ship it", or the same words in the conversation language.`,
      "A dialog that the user closes without an answer is never an approval, so their next message follows this rule of plain chat.",
    ]) expect(s).toContain(t);
  });

  it("names the limits of the tool in Claude Code and splits the questions over several calls", () => {
    const s = gate();
    for (const t of LIMITS) expect(s).toContain(t);
    expect(s).toContain("Keep the approval question in the last call.");
  });

  it("asks the decisions of the reports with the question tool when the session is not an Orca worker", () => {
    const hand = section(read("plan.md"), "Hand off to the executor");
    for (const t of [
      "When a report needs a decision from the user and this session is not an Orca worker, ask it with the harness's question tool, as at the approval gate.",
      "Put the decision in the question, and your recommendation in its first option.",
      "Give only the context that changes the answer, in a few sentences before the call.",
    ]) expect(hand).toContain(t);
    const pub = section(read("plan.md"), "The report of the publish phase");
    expect(pub).toContain("- **needs-decision.** Ask the user the question as at the approval gate.");
    expect(pub).not.toContain("Ask the user the question, write the answer");
  });

  it("tells only a session that is not an Orca worker to ask with the question tool", () => {
    expectOnlyOutsideOrcaWorkers(read("plan.md"));
  });
});

describe("the question tool in dependencies.md", () => {
  const stop = () => between(read("dependencies.md"), "- Stop.", "When the user goes on anyway");

  it("asks the choice about the open blockers with the question tool when the session is not an Orca worker", () => {
    const s = stop();
    for (const t of [
      "When this session is not an Orca worker, ask this choice with the harness's question tool, after the text about the blockers.",
      "Ask it as one question whose options are the three answers, with the answer that you recommend first.",
    ]) expect(s).toContain(t);
  });

  it("asks in plain chat when the harness has no question tool", () => {
    expect(stop()).toContain("When the harness has no question tool, ask in plain chat.");
  });

  it("names the limits of the tool in Claude Code and splits the questions over several calls", () => {
    const s = stop();
    for (const t of LIMITS) expect(s).toContain(t);
  });

  it("tells only a session that is not an Orca worker to ask with the question tool", () => {
    expectOnlyOutsideOrcaWorkers(read("dependencies.md"));
  });
});
