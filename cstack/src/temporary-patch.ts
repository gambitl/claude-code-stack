import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { isRunning, withCommitLock } from "./commit-lock.js";
import type { Io } from "./io.js";
import { runFolder, RunStateError, writeFileAtomic } from "./run-state.js";
import { printTestOutput, runTests } from "./test-run.js";
import type { TestRun } from "./test-run.js";

/** Returns the hexadecimal SHA-256 of the content of a file of the work tree. */
function fileSha256(root: string, file: string): string {
  return createHash("sha256").update(readFileSync(join(root, file))).digest("hex");
}

const isRegularFile = (root: string, file: string) => {
  try {
    return statSync(join(root, file)).isFile();
  } catch {
    return false;
  }
};

/** Returns the SHA-256 of each file of the unit, or null for a path that is not a regular file of the work tree. */
export function unitFileHashes(root: string, files: string[]): Record<string, string | null> {
  return Object.fromEntries(files.map((file) => [file, isRegularFile(root, file) ? fileSha256(root, file) : null]));
}

/** The lines of a list of files, each indented by two spaces. */
export const fileList = (files: string[]): string => files.map((file) => `  ${file}\n`).join("");

/** Returns the files whose hash differs from the saved hashes. */
export function differingFiles(root: string, files: string[], saved: Record<string, string | null> | undefined): string[] {
  const now = unitFileHashes(root, files);
  return files.filter((file) => now[file] !== saved?.[file]);
}

const subfolders = (dir: string): string[] => {
  try {
    return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  } catch {
    return [];
  }
};

/** Returns the marker folders of a run: the unit folders first, by unit number, then the run folder itself. */
export function markersOfRun(runDir: string): string[] {
  const pending = (dir: string) => subfolders(dir).filter((name) => name.endsWith("-pending")).map((name) => join(dir, name));
  const units = subfolders(join(runDir, "units")).filter((name) => /^\d+$/.test(name)).sort((a, b) => Number(a) - Number(b));
  return [...units.flatMap((unit) => pending(join(runDir, "units", unit))), ...pending(runDir)];
}

export type MarkerState =
  | { state: "running"; pid: number }
  | { state: "another worktree"; root: string }
  | { state: "not back"; files: string[] }
  | { state: "back" };

export const real = (path: string): string | undefined => {
  try {
    return realpathSync(path);
  } catch {
    return undefined;
  }
};

export const filesUnder = (dir: string, prefix = ""): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? filesUnder(join(dir, e.name), `${prefix}${e.name}/`) : [`${prefix}${e.name}`],
  );

// A marker of cstack 0.4.1 has no fingerprints. Its copies in `files` are the files before the patch.
function differFromCopies(folder: string, root: string): string[] {
  const copies = join(folder, "files");
  if (!existsSync(copies)) return [];
  return filesUnder(copies).sort().filter((file) => {
    try {
      return !readFileSync(join(root, file)).equals(readFileSync(join(copies, file)));
    } catch {
      return true;
    }
  });
}

/** Gives the state of one marker for a command that runs in the worktree `root`. */
export function markerState(folder: string, root: string): MarkerState {
  let body: { pid?: unknown; root?: unknown; fingerprints?: unknown } | undefined;
  try {
    const parsed: unknown = JSON.parse(readFileSync(join(folder, "marker.json"), "utf8"));
    if (parsed !== null && typeof parsed === "object") body = parsed;
  } catch {
    body = undefined;
  }
  if (typeof body?.pid === "number" && body.pid !== process.pid && isRunning(body.pid)) return { state: "running", pid: body.pid };
  if (typeof body?.root === "string") {
    const here = real(root);
    const there = real(body.root);
    if (there === undefined || there !== here) return { state: "another worktree", root: body.root };
  }
  const prints = body?.fingerprints;
  const files =
    prints !== null && typeof prints === "object"
      ? differingFiles(root, Object.keys(prints), prints as Record<string, string | null>)
      : differFromCopies(folder, root);
  return files.length === 0 ? { state: "back" } : { state: "not back", files };
}

// The words of a marker come from its place: a break of a unit, or any other temporary patch.
function words(folder: string): { what: string; files: string; reference: string } {
  const unit = /^\d+$/.test(basename(dirname(folder))) && basename(dirname(dirname(folder))) === "units" ? basename(dirname(folder)) : undefined;
  return basename(folder) === "break-pending" && unit !== undefined
    ? { what: `break of unit ${unit}`, files: "files of the unit", reference: "its saved passing run" }
    : { what: "temporary patch", files: "files", reference: "their state before the patch" };
}

export type MarkerText = { folder: string; text: string; state: MarkerState["state"] };

/** Gives the texts of the markers of a run. With `remove`, it deletes each marker whose files are back. */
export function reviewMarkers(
  root: string,
  runDir: string,
  remove: boolean,
  afterRead?: (folder: string) => void,
): { back: MarkerText[]; others: MarkerText[] } {
  const back: MarkerText[] = [];
  const others: MarkerText[] = [];
  for (const folder of markersOfRun(runDir)) {
    const w = words(folder);
    const state = markerState(folder, root);
    afterRead?.(folder);
    const add = (text: string) => others.push({ folder, text, state: state.state });
    if (state.state === "back") {
      back.push({
        folder,
        state: "back",
        text: `An earlier ${w.what} did not finish, but the ${w.files} match ${w.reference}, so cstack removed its marker.`,
      });
      if (remove) rmSync(folder, { recursive: true, force: true });
    } else if (state.state === "running") {
      add(
        `Process ${state.pid} is running a ${w.what} right now, so its patch may be on the files. Wait until it ends. To see whether it still runs, use \`ps -p ${state.pid}\`. If that process is not cstack, run \`cstack marker fix\`, which puts the files back and removes the marker ${folder}.`,
      );
    } else if (state.state === "another worktree") {
      add(
        `An earlier ${w.what} did not finish in another worktree, ${state.root}, so its patch may still be on the files there. Run \`cstack marker fix\` in that worktree, which puts the files back and removes the marker ${folder}. If that worktree no longer exists, run \`cstack marker fix\` here.`,
      );
    } else {
      add(
        `An earlier ${w.what} did not finish, and these ${w.files} differ from ${w.reference}:\n${fileList(state.files)}Its patch may still be on disk. Run \`cstack marker fix\`, which puts the files back and removes the marker ${folder}.`,
      );
    }
  }
  return { back, others };
}

/**
 * Reviews the markers of a run, and removes those whose files are back only under the commit lock, after a second review.
 * When the lock does not come, it removes nothing and returns the message of the lock.
 */
export async function reviewMarkersTakingLock(
  root: string,
  runDir: string,
  lock: { path: string; number: number; waitMs: number },
  afterRead?: (folder: string) => void,
): Promise<{ back: MarkerText[]; others: MarkerText[]; lockMessage?: string }> {
  const first = reviewMarkers(root, runDir, false, afterRead);
  if (first.back.length === 0) return first;
  const locked = await withCommitLock(lock.path, lock.number, lock.waitMs, () => reviewMarkers(root, runDir, true));
  if (locked.ok) return locked.value;
  return { back: [], others: reviewMarkers(root, runDir, false).others, lockMessage: locked.message };
}

/** Prints what a review of markers found: a line for each marker removed, a refusal for each other marker. */
function printReview(
  io: Io,
  prefix: string,
  review: { back: MarkerText[]; others: MarkerText[] },
  own?: string,
): void {
  for (const marker of review.back) io.stdout(`${prefix}${marker.text}\n`);
  for (const marker of review.others) {
    const closing = own === undefined ? " Then run this command again." : " Then run this command again. Nothing was applied.";
    io.stderr(`${prefix}${marker.text}${closing}\n`);
  }
}

/** Removes the markers whose files are back and refuses, with exit code 1, while another marker is left. */
export function refuseForMarkers(io: Io, prefix: string, root: string, runDir: string, own?: string): number | undefined {
  const review = reviewMarkers(root, runDir, true);
  printReview(io, prefix, review, own);
  return review.others.length > 0 ? 1 : undefined;
}

/** Warns about each marker that is not back, and never removes a marker. */
export function warnForMarkers(io: Io, prefix: string, root: string, runDir: string): void {
  for (const marker of reviewMarkers(root, runDir, false).others) {
    io.stderr(`${prefix}Warning: ${marker.text}\n`);
  }
}

/**
 * Warns for the markers of the run of a plan file.
 * WHY: some commands accept any plan file name, and a name that has no run folder has no marker to warn about.
 */
export function warnForRun(io: Io, prefix: string, root: string, planFile: string): void {
  try {
    warnForMarkers(io, prefix, root, runFolder(root, planFile));
  } catch (error) {
    if (!(error instanceof RunStateError)) throw error;
  }
}

/** The longest time that one `git apply` of a temporary patch may run. Those calls take milliseconds, so a longer one is a hang. */
export const GIT_APPLY_TIMEOUT_MS = 60_000;

export interface TemporaryPatchOptions<T> {
  root: string;
  runDir: string;
  /** The marker folder to write. Its name ends with `-pending`. */
  marker: string;
  /** The bytes of the patch, read once by the caller. */
  patch: Buffer;
  patchFiles: string[];
  /** The files whose fingerprints are taken before the patch and compared after it. */
  watched: string[];
  test: { script: string; testFile?: string; timeoutMs: number; report: boolean; env?: Record<string, string> };
  lock: { path: string; number: number; waitMs: number };
  /** More fields for `marker.json`. */
  info: Record<string, unknown>;
  io: Io;
  prefix: string;
  words: { stoppedBack: string; notBack: (marker: string, files: string[]) => string };
  /** How long each `git apply` may run. Tests make it short. */
  gitTimeoutMs?: number;
  /** Runs inside the lock before anything is applied. It may return an exit code to stop. */
  beforeApply?: () => number | undefined;
  /** Runs inside the lock after every file is back and the marker is removed. */
  afterBack?: (run: TestRun) => T;
}

export type TemporaryPatchResult<T> =
  | { kind: "stopped"; code: number }
  | { kind: "locked"; message: string }
  | { kind: "does not apply"; says: string }
  | { kind: "timed out"; says: string }
  | { kind: "not back"; files: string[]; run?: TestRun }
  | { kind: "back"; run: TestRun; value: T | undefined };

// WHY: a killed cstack runs no `finally` block, so only a marker on disk keeps the patch visible to the next command.
// The marker is built in a folder whose name does not end with `-pending` and renamed in one step. So a `-pending`
// folder always holds `marker.json`, and a writer that died before the rename has applied no patch.
function writeMarker(folder: string, root: string, files: string[], fingerprints: Record<string, string | null>, info: Record<string, unknown>, patch: Buffer): void {
  const tmp = `${folder}.${process.pid}.tmp`;
  try {
    rmSync(tmp, { recursive: true, force: true });
    for (const file of files) {
      const copy = join(tmp, "files", file);
      mkdirSync(dirname(copy), { recursive: true });
      copyFileSync(join(root, file), copy);
    }
    writeFileAtomic(join(tmp, "break.patch"), patch);
    writeFileAtomic(join(tmp, "marker.json"), `${JSON.stringify({ time: new Date().toISOString(), pid: process.pid, root, fingerprints, ...info }, null, 2)}\n`);
    rmSync(folder, { recursive: true, force: true });
    renameSync(tmp, folder);
  } catch (error) {
    rmSync(tmp, { recursive: true, force: true });
    throw error;
  }
}

// Adds the fingerprints of the watched files as cstack leaves them, so that `cstack marker fix` can tell them from a later change.
function writeLeft(marker: string, root: string, watched: string[]): void {
  const file = join(marker, "marker.json");
  const body: Record<string, unknown> = JSON.parse(readFileSync(file, "utf8"));
  writeFileAtomic(file, `${JSON.stringify({ ...body, left: unitFileHashes(root, watched) }, null, 2)}\n`);
}

export const gitText = (result: { stdout: string; stderr: string }): string => `${result.stdout}${result.stderr}`.trim();

/** Applies a patch, runs the tests and takes the patch off again, while it holds the unit-commit lock. */
export async function runTemporaryPatch<T = undefined>(o: TemporaryPatchOptions<T>): Promise<TemporaryPatchResult<T>> {
  const { root, marker, io, prefix } = o;
  const copy = join(marker, "break.patch");
  const limit = o.gitTimeoutMs ?? GIT_APPLY_TIMEOUT_MS;
  const applyCopy = (...args: string[]) =>
    spawnSync("git", ["apply", ...args, "--recount", copy], { cwd: root, encoding: "utf8", timeout: limit, killSignal: "SIGKILL" });
  const ranOut = (result: { error?: Error }) => (result.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT";
  const timeText = (command: string) => `\`${command}\` did not end within ${limit / 1000} seconds, so cstack stopped it.`;
  const underLock = async (): Promise<TemporaryPatchResult<T>> => {
    const refused = refuseForMarkers(io, prefix, root, o.runDir, marker);
    if (refused !== undefined) return { kind: "stopped", code: refused };
    const early = o.beforeApply?.();
    if (early !== undefined) return { kind: "stopped", code: early };
    const fingerprints = unitFileHashes(root, o.watched);
    try {
      writeMarker(marker, root, [...new Set([...o.patchFiles, ...o.watched.filter((file) => fingerprints[file] !== null)])], fingerprints, o.info, o.patch);
    } catch (error) {
      rmSync(marker, { recursive: true, force: true });
      throw error;
    }
    // WHY: the check reads the copy of the patch as a file. Under load, Node sometimes never finished writing a large
    // standard input, and git then waited forever (ticket #242). Each call has a time limit for any other cause.
    const checked = applyCopy("--check");
    if (checked.status !== 0) {
      rmSync(marker, { recursive: true, force: true });
      return ranOut(checked) ? { kind: "timed out", says: timeText("git apply --check") } : { kind: "does not apply", says: gitText(checked) };
    }
    const applied = applyCopy();
    if (ranOut(applied)) {
      writeLeft(marker, root, o.watched);
      const differing = differingFiles(root, o.watched, fingerprints);
      if (differing.length === 0) {
        rmSync(marker, { recursive: true, force: true });
        return { kind: "timed out", says: timeText("git apply") };
      }
      const files = putBack(io, prefix, root, marker, differing);
      if (files.length === 0) return { kind: "timed out", says: timeText("git apply") };
      io.stderr(`${prefix}${timeText("git apply")}\n${prefix}${o.words.notBack(marker, files)}`);
      return { kind: "not back", files };
    }
    if (applied.status !== 0) {
      rmSync(marker, { recursive: true, force: true });
      return { kind: "does not apply", says: gitText(applied) };
    }
    // The signal handler puts the files back before cstack ends itself, and it never throws.
    const onSignal = () => {
      try {
        applyCopy("-R");
        const left = differingFiles(root, o.watched, fingerprints);
        if (left.length === 0) {
          rmSync(marker, { recursive: true, force: true });
          io.stderr(`${prefix}${o.words.stoppedBack}\n`);
        } else {
          writeLeft(marker, root, o.watched);
          io.stderr(`${prefix}${o.words.notBack(marker, left)}`);
        }
      } catch {
        // Ignored on purpose: the marker stays, and cstack still ends with the signal.
      }
    };
    let removed;
    let run: TestRun;
    try {
      run = await runTests(root, o.test.script, o.test.testFile, o.test.timeoutMs, { report: o.test.report, onSignal, ...(o.test.env === undefined ? {} : { env: o.test.env }) });
    } finally {
      removed = applyCopy("-R");
    }
    printTestOutput(io, run.output);
    const left = differingFiles(root, o.watched, fingerprints);
    if (removed.status !== 0 || left.length > 0) {
      if (ranOut(removed)) io.stderr(`${prefix}${timeText("git apply -R")}\n`);
      else if (removed.status !== 0) io.stderr(`${prefix}git apply -R says: ${gitText(removed)}\n`);
      writeLeft(marker, root, o.watched);
      io.stderr(`${prefix}${o.words.notBack(marker, left)}`);
      return { kind: "not back", files: left, run };
    }
    rmSync(marker, { recursive: true, force: true });
    return { kind: "back", run, value: o.afterBack?.(run) };
  };
  const locked = await withCommitLock(o.lock.path, o.lock.number, o.lock.waitMs, underLock);
  return locked.ok ? locked.value : { kind: "locked", message: locked.message };
}

/** The field of marker.json that holds fingerprints, or undefined. */
export function fingerprintsOf(folder: string, field: "fingerprints" | "left"): Record<string, string | null> | undefined {
  try {
    const body: unknown = JSON.parse(readFileSync(join(folder, "marker.json"), "utf8"));
    const prints = (body as Record<string, unknown> | null)?.[field];
    return prints !== null && typeof prints === "object" ? (prints as Record<string, string | null>) : undefined;
  } catch {
    return undefined;
  }
}

/** Puts back the files that differ, when each is as cstack left it. Returns the files that cannot be put back. */
export function putBack(io: Io, prefix: string, root: string, folder: string, differing: string[]): string[] {
  const prints = fingerprintsOf(folder, "fingerprints");
  const left = fingerprintsOf(folder, "left");
  const copies = join(folder, "files");
  const now = unitFileHashes(root, differing);
  const copyPrints = unitFileHashes(copies, differing);
  const unsafe = differing.filter((file) => {
    if (prints === undefined || left === undefined || left[file] !== now[file]) return true;
    return prints[file] !== null && copyPrints[file] !== prints[file];
  });
  if (unsafe.length > 0) return unsafe;
  for (const file of differing) {
    if (prints?.[file] === null) rmSync(join(root, file), { force: true });
    else {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      copyFileSync(join(copies, file), join(root, file));
    }
  }
  const watched = Object.keys(prints ?? {});
  if (differingFiles(root, watched, prints).length > 0) return differingFiles(root, watched, prints);
  rmSync(folder, { recursive: true, force: true });
  io.stdout(`${prefix}cstack put back these files from ${folder} and removed the marker:\n${fileList(differing)}`);
  return [];
}
