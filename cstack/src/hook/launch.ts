import type { ToolCall } from "./rule.js";

/** The agent type that an Agent call launches: its subagent_type, or "general-purpose" when the field is missing.
 *  undefined for any other tool. It throws when subagent_type is not a string, so judge() asks. */
export function launchedAgent(call: ToolCall): string | undefined {
  if (call.tool !== "Agent") return undefined;
  const type = call.input.subagent_type;
  if (type === undefined) return "general-purpose";
  if (typeof type !== "string") throw new Error("subagent_type is not a string");
  return type;
}
