import { readFileSync } from "node:fs";
import { join } from "node:path";
import { caseName } from "../unit-test-command.js";

type Cases = Array<{ name: string }> | undefined;

/** Reads a saved run of a unit, or undefined when the file is missing or is not JSON. */
function readRun(runDir: string, unit: number, kind: "red" | "green"): Record<string, unknown> | undefined {
  try {
    const run: unknown = JSON.parse(readFileSync(join(runDir, "units", String(unit), `${kind}.json`), "utf8"));
    return typeof run === "object" && run !== null ? (run as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

const namesOf = (cases: unknown): string[] | undefined =>
  Array.isArray(cases) ? (cases as NonNullable<Cases>).map((c) => c?.name).filter((n): n is string => typeof n === "string") : undefined;

// These lines carry no verdict, so they never change the exit code.
export function changedTestLines(runDir: string, units: number[]): string[] {
  const lines: string[] = [];
  for (const unit of units) {
    const change = readRun(runDir, unit, "green")?.testChange;
    if (typeof change !== "object" || change === null) continue;
    const head = `build: unit ${unit}:`;
    lines.push(`${head} the test file changed after the red run, the changed test failed without the code, and the test of the red run passed with the code`);
    const now = namesOf((change as { withoutCode?: { cases?: unknown } }).withoutCode?.cases);
    const before = namesOf(readRun(runDir, unit, "red")?.cases);
    if (now === undefined || before === undefined || now.length === 0 || before.length === 0) continue;
    const gone = before.filter((name) => !now.includes(name));
    if (gone.length > 0) lines.push(`${head} these cases of the red run are no longer in the changed test: ${gone.map(caseName).join(", ")}`);
  }
  return lines;
}
