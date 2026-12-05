import type { ToolCall } from "./rule.js";

/** Reads the hook input that Claude Code sends: the tool name and the tool input. */
export function readHookInput(raw: Buffer): ToolCall {
  const value = JSON.parse(raw.toString("utf8")) as { tool_name: string; tool_input: Record<string, unknown> };
  return { tool: value.tool_name, input: value.tool_input };
}
