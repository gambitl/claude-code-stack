// WHY: the independent-review check refuses any uncommitted change, so the review always describes the commit that goes to the pull request.
import { spawnSync } from "node:child_process";
import { closeSync, linkSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, writeSync } from "node:fs";
import { join } from "node:path";
import { RunStateError, runFolder, type SavedReport } from "../run-state.js";

export const REPORT_KINDS = ["independent-review"] as const;

export interface Report {
  kind: string;
  text: string;
}

/** `root` is the repository root. `run` is the run name. `planFile` is the plan path from that root, when the caller has one. Only the reader of the newest review uses it. */
export interface Where {
  root: string;
  run: string;
  planFile?: string;
}

const MAX_PATHS = 10;

function git(cwd: string, args: string[]) {
  return spawnSync("git", args, { cwd, encoding: "utf8" });
}

/** The paths that `git status` reports, so a file covered by `.gitignore` never counts. */
export function changedPaths(root: string): string[] {
  const status = git(root, ["status", "--porcelain=v1", "-z", "--untracked-files=all"]);
  if (status.status !== 0) throw new RunStateError(`git status failed: ${status.stderr.trim()}`);
  const paths: string[] = [];
  const entries = status.stdout.split("\0").filter(Boolean);
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    paths.push(entry.slice(3));
    // A rename or a copy is followed by its old path.
    if (/[RC]/.test(entry.slice(0, 2))) i++;
  }
  return paths;
}

/** At most ten paths, then the count of the others. */
function listPaths(paths: string[]): string {
  const more = paths.length > MAX_PATHS ? `, and ${paths.length - MAX_PATHS} more` : "";
  return `${paths.slice(0, MAX_PATHS).join(", ")}${more}`;
}

/** Returns every reason to refuse a report. An empty list means it is accepted. */
export function checkReport(report: Report, where: Where): string[] {
  if (!(REPORT_KINDS as readonly string[]).includes(report.kind)) {
    return [`The kind ${report.kind} is not allowed. Allowed kinds: ${REPORT_KINDS.join(", ")}.`];
  }
  if (!report.text.trim()) return ["An independent-review report needs a text that is not empty."];
  const changed = changedPaths(where.root);
  return changed.length > 0
    ? [`The worktree has uncommitted changes: ${listPaths(changed)}. Commit them, then submit the report again. Nothing was saved.`]
    : [];
}

const reportsFolder = (where: Where) => join(runFolder(where.root, where.run), "reports");

/** Writes `<folder>/<time>-<kind>.json` and never replaces a file that exists. Returns the path. */
function saveInFolder(folder: string, record: { kind: string; text: string; helper?: string; commit?: string; tests?: SavedReport["tests"] }, now: Date): string {
  mkdirSync(folder, { recursive: true });
  const time = now.toISOString();
  const content = `${JSON.stringify({ ...record, time }, null, 2)}\n`;
  const temporary = join(folder, `.${process.pid}-${Date.now()}.tmp`);
  const fd = openSync(temporary, "wx");
  try {
    writeSync(fd, content);
  } finally {
    closeSync(fd);
  }
  try {
    const stem = `${time.replace(/:/g, "-")}-${record.kind}`;
    for (let counter = 0; ; counter++) {
      const target = join(folder, `${stem}${counter ? `-${counter + 1}` : ""}.json`);
      try {
        // A hard link fails when the name exists, so two saves at the same time never overwrite each other.
        linkSync(temporary, target);
        return target;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      }
    }
  } finally {
    rmSync(temporary, { force: true });
  }
}

/** Writes `reports/<time>-<kind>.json`. It never replaces a report that exists. Returns the path. */
export function saveReport(
  where: Where,
  report: { kind: SavedReport["kind"]; text: string; commit?: string; tests?: SavedReport["tests"] },
  now = new Date(),
): string {
  const { kind, text, commit, tests } = report;
  return saveInFolder(reportsFolder(where), { kind, text, ...(commit === undefined ? {} : { commit }), ...(tests === undefined ? {} : { tests }) }, now);
}

function readReports(where: Where): { path: string; report: SavedReport }[] {
  const folder = reportsFolder(where);
  let names: string[];
  try {
    names = readdirSync(folder).filter((name) => name.endsWith(".json"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  return names.sort().map((name) => {
    const path = join(folder, name);
    try {
      return { path, report: JSON.parse(readFileSync(path, "utf8")) as SavedReport };
    } catch {
      throw new RunStateError(`The report file ${path} is not valid JSON.`);
    }
  });
}

/** The time of the latest saved done report, or nothing. */
export function lastAcceptedDoneReportAt(where: Where): string | undefined {
  return readReports(where)
    .filter(({ report }) => report.kind === "done")
    .map(({ report }) => report.time)
    .sort((a, b) => Date.parse(a) - Date.parse(b))
    .at(-1);
}

/** The newest saved record of the independent reviewer, with the files that changed after its test run. */
export interface ReviewerReport {
  /** The path of the saved record. */
  path: string;
  report: SavedReport;
  /** The files, other than the plan file, that differ between the commit of the record and `HEAD`. Undefined when git cannot read that commit. */
  changedSince: string[] | undefined;
}

/**
 * The newest record of the kind `independent-review`, by its time, or nothing.
 * At the same time, a record with `tests` wins over a record without it.
 */
export function newestReviewerReport(where: Where): ReviewerReport | undefined {
  const time = (report: SavedReport) => Date.parse(report.time);
  const newest = readReports(where)
    .filter(({ report }) => report.kind === "independent-review")
    .sort((a, b) => time(a.report) - time(b.report) || Number(a.report.tests !== undefined) - Number(b.report.tests !== undefined))
    .at(-1);
  if (!newest) return undefined;
  const { commit } = newest.report;
  let changedSince: string[] | undefined;
  if (commit !== undefined && /^[0-9a-f]{40}$/.test(commit)) {
    const diff = git(where.root, ["diff", "--name-only", "-z", "--no-renames", commit, "HEAD"]);
    if (diff.status === 0) changedSince = diff.stdout.split("\0").filter((path) => path && path !== where.planFile);
  }
  return { ...newest, changedSince };
}
