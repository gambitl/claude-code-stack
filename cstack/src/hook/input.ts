import type { ToolCall } from "./rule.js";

/** A hook input that cannot be used. Its message is one of cstack's own sentences, never text of the input. */
export class HookInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HookInputError";
  }
}

/** Reads the hook input that Claude Code sends: the tool name and the tool input. */
export function readHookInput(raw: Buffer | undefined): ToolCall {
  if (raw === undefined || raw.length === 0) throw new HookInputError("It received no input.");
  let value: unknown;
  try {
    value = JSON.parse(raw.toString("utf8"));
  } catch {
    throw new HookInputError("Its input is not valid JSON.");
  }
  const v = value as { tool_name?: unknown; tool_input?: unknown } | null;
  const input = v?.tool_input;
  if (typeof v?.tool_name !== "string" || typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new HookInputError("Its input is not an object with a tool name and a tool input.");
  }
  return { tool: v.tool_name, input: input as Record<string, unknown> };
}
