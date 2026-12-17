// WHY: ADR-PVL-D, docs/decisions/ADR-PVL-D-the-shape-of-a-hook-rule.md, and ADR-CCR-B,
// docs/decisions/ADR-CCR-B-what-the-hook-refuses-during-a-run.md. A rule returns one answer, or a table
// with one answer for each known role, and judge() alone picks the row. So the "ask when the role is unknown"
// decision lives in one place.

export type KnownRole = "main session" | "builder" | "CTO advisor" | "independent reviewer" | "plugin helper";
export type Role = KnownRole | "unknown";

export interface ToolCall {
  tool: string;
  input: Readonly<Record<string, unknown>>;
}

export interface RunContext {
  cwd: string;
  gitDir: string;
  commonDir: string;
  run: string;
  folder: string;
}

// WHY: ADR-PVL-D and its amendment of 2026-12-07. The optional quote is the part of the call that the rule matched.
// The user sees it, but the hook log never holds it.
export type Answer = { decision: "allow" } | { decision: "deny" | "ask"; reason: string; quote?: string };
export type Refusal = { decision: "deny"; reason: string; quote?: string };
// WHY: ADR-CCR-B. The optional otherAgent is the only answer a table can give to an unknown agent, and it can only
// be a "deny". So an unknown agent never gets a looser answer than an "ask".
export type RuleResult = Answer | { byRole: Readonly<Record<KnownRole, Answer>>; otherAgent?: Refusal };

export interface Rule {
  name: string;
  check(call: ToolCall, run: RunContext): RuleResult;
}

export type Verdict = { decision: "allow" } | { decision: "deny" | "ask"; reason: string; quote?: string; rule: string };

/** The reason of an "ask" that the guard gives when it fails. Only cstack's own words go in the sentence. */
export function guardFailed(sentence: string): string {
  return `The guard of this cstack run failed, so it cannot check this call. ${sentence} Look at the problem before you answer.`;
}

/** Asks every rule and keeps the strictest answer. Between equal answers, the first rule wins. */
export function judge(call: ToolCall, role: Role, run: RunContext, rules: readonly Rule[]): Verdict {
  let best: Verdict = { decision: "allow" };
  for (const rule of rules) {
    let answer: Answer;
    try {
      const result = rule.check(call, run);
      answer = known(rule.name, "byRole" in result ? pickRow(rule.name, result, role) : result);
    } catch {
      answer = { decision: "ask", reason: guardFailed(`Its rule ${rule.name} failed.`) };
    }
    if (answer.decision === "deny" && best.decision !== "deny") best = { ...answer, rule: rule.name };
    else if (answer.decision === "ask" && best.decision === "allow") best = { ...answer, rule: rule.name };
  }
  return best;
}

// WHY: the guard fails closed. Only the types stop a rule from giving another decision, or a "deny" or an "ask"
// without a reason, so judge() checks the answer at run time and asks the user instead of letting the call through.
function known(name: string, answer: unknown): Answer {
  if (typeof answer === "object" && answer !== null) {
    const { decision, reason, quote } = answer as { decision?: unknown; reason?: unknown; quote?: unknown };
    if (decision === "allow") return { decision };
    if ((decision === "deny" || decision === "ask") && typeof reason === "string") {
      if (quote === undefined) return { decision, reason };
      if (typeof quote === "string") return { decision, reason, quote };
    }
  }
  return { decision: "ask", reason: guardFailed(`Its rule ${name} gave an answer that cstack does not know.`) };
}

/** Picks the row of the role. An unknown role gets the otherAgent refusal of the table. Without one, it gets an "ask",
 *  unless every row says the same thing. */
function pickRow(name: string, result: { byRole: Readonly<Record<KnownRole, Answer>>; otherAgent?: Refusal }, role: Role): Answer {
  const table = result.byRole;
  if (role !== "unknown") return table[role];
  if (result.otherAgent !== undefined) return refusal(name, result.otherAgent);
  const rows = Object.values(table);
  if (rows.every((row) => JSON.stringify(row) === JSON.stringify(rows[0]))) return rows[0];
  return {
    decision: "ask",
    reason: `cstack cannot tell which agent made this call, so its rule ${name} cannot decide. Look at the call before you answer.`,
  };
}

// WHY: otherAgent goes through known() like any row, and only a "deny" is allowed there.
function refusal(name: string, answer: unknown): Answer {
  const checked = known(name, answer);
  if (checked.decision === "deny") return checked;
  return { decision: "ask", reason: guardFailed(`Its rule ${name} gave an answer that cstack does not know.`) };
}
