import { copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import type { CaseOutcome } from "./junit-report.js";
import { writeFileAtomic } from "./run-state.js";
import { isTestFile } from "./unit-files.js";
import { unitFileHashes } from "./unit-test-runs.js";

/** An accepted break, as `units/<n>/break-<k>.json` keeps it. It never holds a failure message. */
export interface SavedBreak {
  time: string;
  criterion: number;
  /** The case of the criterion, written by `caseName()`. */
  case: string;
  command: string;
  exitCode: number | undefined;
  /** HEAD before the run. */
  commit: string;
  testFile: string;
  patchSha256: string;
  patchFiles: string[];
  /** Every case of the report under the patch, in report order. */
  cases: Array<{ name: string; outcome: CaseOutcome }>;
}

/** Saves an accepted break: the log, a copy of the patch, and last the result. */
export function saveBreak(runDir: string, unit: number, saved: SavedBreak, log: string, patch: Buffer): void {
  const base = join(runDir, "units", String(unit), `break-${saved.criterion}`);
  writeFileAtomic(`${base}.log`, log);
  writeFileAtomic(`${base}.patch`, patch);
  writeFileAtomic(`${base}.json`, `${JSON.stringify(saved, null, 2)}\n`);
}

/** The lines of a list of files, each indented by two spaces. */
export const fileList = (files: string[]): string => files.map((file) => `  ${file}\n`).join("");

/** Returns the paths of a patch from the output of `git apply --numstat -z`. A rename lists only its new path there. */
export function numstatPaths(output: string): string[] {
  return output.split("\0").filter((entry) => entry !== "").map((entry) => entry.split("\t")[2]).filter((p) => p !== undefined);
}

/** Returns one line for each path of a patch that a break may not change, in the order of the patch. */
export function forbiddenPatchPaths(paths: string[], unitFiles: string[], testFile: string, n: number): string[] {
  const own = new Set(unitFiles.map((f) => f.toLowerCase()));
  const lines: string[] = [];
  for (const path of paths) {
    if (!own.has(path.toLowerCase())) lines.push(`  ${path} is not a file of unit ${n}.`);
    else if (isTestFile(path, testFile)) lines.push(`  ${path} is a test file.`);
  }
  return lines;
}

/** The folder that keeps the patch of a break that may not be finished. It counts as present as soon as it exists. */
export const markerFolder = (runDir: string, unit: number): string => join(runDir, "units", String(unit), "break-pending");

/** The private copy of the patch in the marker. Every git call after the checks reads this copy, never the file the user gave. */
export const markerPatch = (runDir: string, unit: number): string => join(markerFolder(runDir, unit), "break.patch");

export const hasMarker = (runDir: string, unit: number): boolean => existsSync(markerFolder(runDir, unit));

export const removeMarker = (runDir: string, unit: number): void => rmSync(markerFolder(runDir, unit), { recursive: true, force: true });

// WHY: a killed cstack runs no `finally` block, so only a marker on disk keeps the patch visible to the next command.
/** Writes a copy of each file the patch changes, then the patch, and last `marker.json`. */
export function writeMarker(
  runDir: string,
  unit: number,
  root: string,
  info: { criterion: number; patch: string; files: string[] },
  patch: Buffer,
): void {
  const folder = markerFolder(runDir, unit);
  for (const file of info.files) {
    const copy = join(folder, "files", file);
    mkdirSync(dirname(copy), { recursive: true });
    copyFileSync(join(root, file), copy);
  }
  writeFileAtomic(markerPatch(runDir, unit), patch);
  writeFileAtomic(join(folder, "marker.json"), `${JSON.stringify({ time: new Date().toISOString(), ...info }, null, 2)}\n`);
}

/** Returns the files of the unit whose hash differs from the saved passing run. */
export function differingFiles(root: string, files: string[], saved: Record<string, string | null> | undefined): string[] {
  const now = unitFileHashes(root, files);
  return files.filter((file) => now[file] !== saved?.[file]);
}

/** The text of exit code 6, without its prefix. */
export function notBackText(n: number, marker: string, differ: string[]): string {
  return (
    `These files of unit ${n} do not match its saved passing run after cstack removed the patch:\n` +
    fileList(differ) +
    `Put them back before anything else. Copy them from ${marker}/files, or remove the patch with \`git apply -R --recount ${marker}/break.patch\` from the root of the repository. Until then, \`cstack unit commit ${n}\` and \`cstack unit break ${n}\` refuse the unit. Nothing is saved.\n`
  );
}
