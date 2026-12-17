import { BUILDER, CTO_ADVISOR, INDEPENDENT_REVIEWER, PLUGIN_PREFIX } from "../agent-types.js";
import type { Role, ToolCall } from "./rule.js";

/** A hook input that cannot be used. Its message is one of cstack's own sentences, never text of the input. */
export class HookInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HookInputError";
  }
}

/** Reads the hook input that Claude Code sends: the tool name and the tool input. */
export function readHookInput(raw: Buffer | undefined): { call: ToolCall; role: Role; agent: string; mode: string | undefined } {
  if (raw === undefined || raw.length === 0) throw new HookInputError("It received no input.");
  let value: unknown;
  try {
    value = JSON.parse(raw.toString("utf8"));
  } catch {
    throw new HookInputError("Its input is not valid JSON.");
  }
  const v = value as { tool_name?: unknown; tool_input?: unknown; agent_type?: unknown; agent_id?: unknown; permission_mode?: unknown } | null;
  const input = v?.tool_input;
  if (typeof v?.tool_name !== "string" || typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new HookInputError("Its input is not an object with a tool name and a tool input.");
  }
  const agent =
    typeof v.agent_type === "string" ? v.agent_type : v.agent_type === undefined && v.agent_id === undefined ? "main session" : "unknown agent";
  return { call: { tool: v.tool_name, input: input as Record<string, unknown> }, role: roleOf(v.agent_type, v.agent_id), agent, mode: typeof v.permission_mode === "string" ? v.permission_mode : undefined };
}

/** The role is "main session" only when the input has neither agent_type nor agent_id. */
export function roleOf(agentType: unknown, agentId: unknown): Role {
  if (agentType === undefined) return agentId === undefined ? "main session" : "unknown";
  if (typeof agentType !== "string") return "unknown";
  if (agentType === BUILDER) return "builder";
  if (agentType === CTO_ADVISOR) return "CTO advisor";
  if (agentType === INDEPENDENT_REVIEWER) return "independent reviewer";
  return agentType.startsWith(PLUGIN_PREFIX) ? "plugin helper" : "unknown";
}
