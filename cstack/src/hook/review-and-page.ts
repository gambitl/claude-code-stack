import { INDEPENDENT_REVIEWER } from "../agent-types.js";
import { launchedAgent } from "./launch.js";
import { isCstack } from "./run-records.js";
import { commandsOf } from "./shell.js";
import type { Answer, Refusal, Rule, RuleResult, ToolCall } from "./rule.js";

const COMMON = "If you cannot go on without it, stop and report the refusal, and do not try another form of the command.";
const REVIEW_REASON = `This cstack run refuses the launch of \`${INDEPENDENT_REVIEWER}\` from a sub-agent, because only the main session launches the independent review, after the builder reports \`done\`. If you want a review of your own, launch another agent type. ${COMMON}`;
const PAGE_REASON = `This cstack run refuses \`cstack page save\` from this agent, because only the main session and the builder save the page. Put your decisions and your questions in your final report instead. ${COMMON}`;

const isClaude = (word: string): boolean => word === "claude" || word.endsWith("/claude");
const normal = (type: string): string => type.trim().toLowerCase();

/** The `claude` commands of a Bash call that start the independent reviewer, as `claude <arguments>`. */
function claudeLaunches(command: string): string[] {
  const found: string[] = [];
  for (const args of commandsOf(command, isClaude)) {
    const hit = args.some((arg, i) => {
      const value = arg === "--agent" ? args[i + 1] : arg.startsWith("--agent=") ? arg.slice("--agent=".length) : undefined;
      return value !== undefined && normal(value) === INDEPENDENT_REVIEWER;
    });
    if (hit) found.push(["claude", ...args].join(" "));
  }
  return found;
}

const bashCommand = (call: ToolCall): string | undefined =>
  call.tool === "Bash" && typeof call.input.command === "string" ? call.input.command : undefined;

/** Refuses the launch of the independent reviewer from every agent but the main session. */
export const reviewLaunch: Rule = {
  name: "review-launch",
  check(call): RuleResult {
    const command = bashCommand(call);
    let quote: string | undefined;
    let hit = false;
    const type = launchedAgent(call);
    if (type !== undefined) hit = normal(type) === INDEPENDENT_REVIEWER;
    else if (command !== undefined) {
      quote = claudeLaunches(command)[0];
      hit = quote !== undefined;
    }
    if (!hit) return { decision: "allow" };
    const deny: Refusal = quote === undefined ? { decision: "deny", reason: REVIEW_REASON } : { decision: "deny", reason: REVIEW_REASON, quote };
    const allow: Answer = { decision: "allow" };
    return {
      byRole: { "main session": allow, builder: deny, "CTO advisor": deny, "independent reviewer": deny, "plugin helper": deny },
      otherAgent: deny,
    };
  },
};

/** Refuses `cstack page save` from every agent but the main session and the builder. */
export const pageSave: Rule = {
  name: "page-save",
  check(call): RuleResult {
    const command = bashCommand(call);
    if (command === undefined) return { decision: "allow" };
    const found = commandsOf(command, isCstack).find((args) => args[0] === "page" && args[1] === "save");
    if (found === undefined) return { decision: "allow" };
    const deny: Refusal = { decision: "deny", reason: PAGE_REASON, quote: ["cstack", ...found].join(" ") };
    const allow: Answer = { decision: "allow" };
    return {
      byRole: { "main session": allow, builder: allow, "CTO advisor": deny, "independent reviewer": deny, "plugin helper": deny },
      otherAgent: deny,
    };
  },
};
