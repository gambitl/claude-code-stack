import { commandsOf } from "./shell.js";
import { isCstack } from "./run-records.js";
import type { Answer, KnownRole, Rule, RuleResult, ToolCall } from "./rule.js";

const OPTIONS_WITH_VALUE = new Set(["--moment", "--topic", "--run"]);
const VERDICTS = new Set(["go", "stop", "send-back"]);

const verdictReason = (kind: string): string =>
  `This cstack run refuses \`cstack report submit ${kind}\` from the main session, because only the CTO advisor records its own verdict. Launch the CTO advisor as the guide of the phase says. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.`;
const ANSWER_REASON =
  "This cstack run refuses `cstack report submit answer` from a sub-agent, because only the main session records the answer of the user. Put the question in your final message instead. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.";

/** The kind of each `cstack report submit` command of a Bash call, with the text of the command. */
function submits(call: ToolCall): { kind: string; text: string }[] {
  const command = call.input.command;
  if (call.tool !== "Bash" || typeof command !== "string") return [];
  const found: { kind: string; text: string }[] = [];
  for (const args of commandsOf(command, isCstack)) {
    if (args[0] !== "report" || args[1] !== "submit") continue;
    let i = 2;
    while (i < args.length && args[i].startsWith("-")) i += OPTIONS_WITH_VALUE.has(args[i]) ? 2 : 1;
    if (i < args.length) found.push({ kind: args[i], text: ["cstack", ...args].join(" ") });
  }
  return found;
}

/** Refuses a verdict from the main session and an answer from a sub-agent. Every other kind stays allowed. */
export const reportRoles: Rule = {
  name: "report-roles",
  check(call): RuleResult {
    const main: Answer[] = [];
    const sub: Answer[] = [];
    for (const { kind, text } of submits(call)) {
      if (VERDICTS.has(kind)) main.push({ decision: "deny", reason: verdictReason(kind), quote: text });
      else if (kind === "answer") sub.push({ decision: "deny", reason: ANSWER_REASON, quote: text });
    }
    const allow: Answer = { decision: "allow" };
    const row = (answers: Answer[]): Answer => answers[0] ?? allow;
    const table: Record<KnownRole, Answer> = {
      "main session": row(main),
      builder: row(sub),
      "CTO advisor": row(sub),
      "independent reviewer": row(sub),
      "plugin helper": row(sub),
    };
    return { byRole: table };
  },
};
