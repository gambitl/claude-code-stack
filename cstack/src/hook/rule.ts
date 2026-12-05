// WHY: a rule returns one answer, or a table with one answer for each known role, and judge() alone
// picks the row. So the "ask when the role is unknown" decision lives in one place.
// See docs/decisions/ADR-PVL-D-the-shape-of-a-hook-rule.md (ADR-PVL-D).

export type KnownRole = "main session" | "executor" | "implementer" | "plugin helper";
export type Role = KnownRole | "unknown";

export interface ToolCall {
  tool: string;
  input: Readonly<Record<string, unknown>>;
}

export interface RunContext {
  cwd: string;
  gitDir: string;
  commonDir: string;
  planFile: string;
  folder: string;
}

export type Answer = { decision: "allow" } | { decision: "deny" | "ask"; reason: string };
export type RuleResult = Answer | { byRole: Readonly<Record<KnownRole, Answer>> };

export interface Rule {
  name: string;
  check(call: ToolCall, run: RunContext): RuleResult;
}

export type Verdict = { decision: "allow" } | { decision: "deny" | "ask"; reason: string; rule: string };

/** Asks every rule and keeps the strictest answer. Between equal answers, the first rule wins. */
export function judge(call: ToolCall, role: Role, run: RunContext, rules: readonly Rule[]): Verdict {
  let best: Verdict = { decision: "allow" };
  for (const rule of rules) {
    const result = rule.check(call, run);
    const answer: Answer = "byRole" in result ? result.byRole[role as KnownRole] : result;
    if (answer.decision === "deny" && best.decision !== "deny") best = { ...answer, rule: rule.name };
    else if (answer.decision === "ask" && best.decision === "allow") best = { ...answer, rule: rule.name };
  }
  return best;
}
