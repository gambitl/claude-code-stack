import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";
import { isRunning } from "./commit-lock.js";
import { unitFileHashes } from "./unit-test-runs.js";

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

const real = (path: string): string | undefined => {
  try {
    return realpathSync(path);
  } catch {
    return undefined;
  }
};

const filesUnder = (dir: string, prefix = ""): string[] =>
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
