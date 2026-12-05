import { readFileSync } from "node:fs";
import { join } from "node:path";

const FIELDS = ["time", "rule", "decision", "tool", "agent", "reason"] as const;

/** The text of one field as JSON.stringify writes it, without the outer quotes, with the characters from U+007F to U+009F escaped too. */
function escape(value: string): string {
  return JSON.stringify(value)
    .slice(1, -1)
    .replace(/[\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

/** One line for each line of the hook log of the run, and no line when the file does not exist. */
export function hookLogLines(folder: string): string[] {
  let text: string;
  try {
    text = readFileSync(join(folder, "hook-log.jsonl"), "utf8");
  } catch {
    return [];
  }
  const rows = text.split("\n");
  if (rows.at(-1) === "") rows.pop();
  return rows.map((row, index) => {
    let value: unknown;
    try {
      value = JSON.parse(row);
    } catch {
      value = undefined;
    }
    const entry = value as Record<string, unknown> | null | undefined;
    if (typeof entry !== "object" || entry === null || Array.isArray(entry) || FIELDS.some((f) => typeof entry[f] !== "string")) {
      return `hook: line ${index + 1} of the hook log cannot be read`;
    }
    const f = (name: (typeof FIELDS)[number]): string => escape(entry[name] as string);
    return `hook: ${f("time")}, rule ${f("rule")}, ${f("decision")} on a ${f("tool")} call of ${f("agent")}: ${f("reason")}`;
  });
}
