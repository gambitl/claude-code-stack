import type { TestCase } from "../junit-report.js";

const fails = (c: TestCase | undefined) => c !== undefined && (c.outcome === "failed" || c.outcome === "error");

/** Compares the first run of a file with its second run, case by case, in the order of the first run. */
export function compareRuns(first: TestCase[], second: TestCase[]): { failedTwice: string[]; unstable: string[] } {
  const failedTwice: string[] = [];
  const unstable: string[] = [];
  for (const c of first) {
    if (!fails(c)) continue;
    const again = second.find((s) => s.name === c.name);
    if (again?.outcome === "passed") unstable.push(c.name);
    else failedTwice.push(c.name);
  }
  return { failedTwice, unstable };
}
