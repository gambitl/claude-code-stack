import type { TestCase } from "../junit-report.js";
import { caseName } from "../test-files.js";

/** The cases of one old test file that ran twice, with the version that ran. */
export interface FileRun {
  file: string;
  /** The words that name the version, as `listOldTests()` gives them. */
  version: string;
  /** The snapshot whose change made this test file run. */
  snapshot?: string;
  failedTwice: string[];
  unstable: string[];
}

export interface FailingCase {
  file: string;
  case: string;
  version: string;
  snapshot?: string;
}

export interface UnstableCase {
  file: string;
  case: string;
  version: string;
  snapshot?: string;
}

export interface Verdict {
  failing: FailingCase[];
  unstable: UnstableCase[];
}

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

/** The words of a case in a message. */
export function caseWords(file: string, name: string): string {
  return `\`${file}\`: ${caseName(name)}`;
}

/** Lists each case that failed twice as failing, and each case that passed the second run as unstable. */
export function judgeFailures(runs: FileRun[]): Verdict {
  const verdict: Verdict = { failing: [], unstable: [] };
  for (const run of runs) {
    const snap = run.snapshot === undefined ? {} : { snapshot: run.snapshot };
    for (const name of run.unstable) verdict.unstable.push({ file: run.file, case: name, version: run.version, ...snap });
    for (const name of run.failedTwice) verdict.failing.push({ file: run.file, case: name, version: run.version, ...snap });
  }
  return verdict;
}

/** `in <version>`, or the same with the snapshot that made the test file run. */
export const inVersion = (c: { version: string; snapshot?: string }) => (c.snapshot === undefined ? `in ${c.version}` : `with its snapshot \`${c.snapshot}\` in ${c.version}`);
