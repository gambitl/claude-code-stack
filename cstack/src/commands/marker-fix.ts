import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { withCommitLock } from "../commit-lock.js";
import type { Io } from "../io.js";
import { locatePlan } from "../plan/locate.js";
import { runFolder } from "../run-state.js";
import { differingFiles, fileList, markerState, markersOfRun, type MarkerState } from "../temporary-patch.js";
import { unitFileHashes } from "../unit-test-runs.js";
import { failWith } from "./errors.js";
import { commitLockPath, DEFAULT_LOCK_WAIT_MS } from "./unit-commit.js";

const USAGE = "Usage: cstack marker fix [--plan <file>]";
const prefix = "cstack marker fix: ";

const git = (root: string, args: string[]) => spawnSync("git", args, { cwd: root, encoding: "utf8" });

/** The field of marker.json that holds fingerprints, or undefined. */
function fingerprintsOf(folder: string, field: "fingerprints" | "left"): Record<string, string | null> | undefined {
  try {
    const body: unknown = JSON.parse(readFileSync(join(folder, "marker.json"), "utf8"));
    const prints = (body as Record<string, unknown> | null)?.[field];
    return prints !== null && typeof prints === "object" ? (prints as Record<string, string | null>) : undefined;
  } catch {
    return undefined;
  }
}

const realOrUndefined = (path: string): string | undefined => {
  try {
    return realpathSync(path);
  } catch {
    return undefined;
  }
};

const markerRoot = (folder: string): string | undefined => {
  try {
    const root = (JSON.parse(readFileSync(join(folder, "marker.json"), "utf8")) as { root?: unknown } | null)?.root;
    return typeof root === "string" ? root : undefined;
  } catch {
    return undefined;
  }
};

const filesUnder = (dir: string, prefix = ""): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesUnder(join(dir, e.name), `${prefix}${e.name}/`) : [`${prefix}${e.name}`]));

/** The files of this worktree that differ from the marker, when the marker is left over whatever its process id says. */
function ownFiles(root: string, folder: string): string[] {
  const prints = fingerprintsOf(folder, "fingerprints");
  if (prints !== undefined) return differingFiles(root, Object.keys(prints), prints);
  const copies = join(folder, "files");
  let list: string[] = [];
  try {
    list = filesUnder(copies).sort();
  } catch {
    return [];
  }
  const now = unitFileHashes(root, list);
  const before = unitFileHashes(copies, list);
  return list.filter((file) => now[file] !== before[file]);
}

/** Puts back the files that differ, when each is as cstack left it. Returns the files that cannot be put back. */
function putBack(io: Io, root: string, folder: string, differing: string[]): string[] {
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

/** Handles one marker under the lock. Returns true when it refused the marker. */
function fixOne(io: Io, root: string, folder: string): boolean {
  let state: MarkerState = markerState(folder, root);
  // Every round trip of this worktree holds the commit lock while its marker exists, so a marker of this worktree is left over.
  const owner = markerRoot(folder);
  if (state.state === "running" && owner !== undefined && realOrUndefined(owner) === realOrUndefined(root)) {
    const files = ownFiles(root, folder);
    state = files.length === 0 ? { state: "back" } : { state: "not back", files };
  }
  if (state.state === "another worktree" && realOrUndefined(state.root) === undefined) {
    rmSync(folder, { recursive: true, force: true });
    io.stdout(`${prefix}The worktree ${state.root} of ${folder} no longer exists, so no file can hold its patch, and cstack removed the marker.\n`);
    return false;
  }
  if (state.state === "back") {
    rmSync(folder, { recursive: true, force: true });
    io.stdout(`${prefix}The files of ${folder} were already back, so cstack removed the marker.\n`);
    return false;
  }
  if (state.state === "running") {
    io.stderr(`${prefix}Process ${state.pid} is running a patch of ${folder} right now. Wait until it ends, then run \`cstack marker fix\` again.\n`);
    return true;
  }
  if (state.state === "another worktree") {
    io.stderr(`${prefix}The marker ${folder} belongs to another worktree, ${state.root}. Run \`cstack marker fix\` in that worktree.\n`);
    return true;
  }
  const patch = join(folder, "break.patch");
  const flags = ["apply", "-R", "--recount"];
  if (git(root, [...flags, "--check", patch]).status !== 0 || git(root, [...flags, patch]).status !== 0) {
    const unsafe = putBack(io, root, folder, state.files);
    if (unsafe.length === 0) return false;
    io.stderr(
      `${prefix}cstack cannot put these files back safely from ${folder}, because they changed after cstack left them, or the marker holds no copy of them:\n${fileList(unsafe)}No file was changed, and the marker stays. Put these files back as they were before the patch yourself, then run \`cstack marker fix\` again.\n`,
    );
    return true;
  }
  const prints = fingerprintsOf(folder, "fingerprints");
  const left = prints === undefined ? [] : differingFiles(root, Object.keys(prints), prints);
  rmSync(folder, { recursive: true, force: true });
  let text = `${prefix}cstack took the patch of ${folder} off the files with git apply -R and removed the marker.\n`;
  if (left.length > 0) text += `These files still differ from their state before the patch, because they changed after it:\n${fileList(left)}`;
  io.stdout(text);
  return false;
}

// WHY: ADR-PVL-B. The hook refuses a change of the run records by hand, so a leftover marker is fixed by this cstack command.
/** Puts the files of each leftover marker of the run back, then removes the marker. */
export async function markerFix(args: string[], io: Io, cwd: string = process.cwd(), lockWaitMs: number = DEFAULT_LOCK_WAIT_MS): Promise<number> {
  let plan: string | undefined;
  try {
    plan = parseArgs({ args, options: { plan: { type: "string" } }, strict: true, allowPositionals: false }).values.plan;
  } catch (error) {
    io.stderr(`${prefix}${error instanceof Error ? error.message : String(error)}\n${USAGE}\n`);
    return 2;
  }
  let root: string;
  let runDir: string;
  try {
    const located = locatePlan(cwd, plan);
    root = located.root;
    runDir = runFolder(root, located.relative);
  } catch (error) {
    return failWith(error, io, prefix);
  }
  const locked = await withCommitLock(commitLockPath(root), 0, lockWaitMs, () => {
    const folders = markersOfRun(runDir);
    if (folders.length === 0) {
      io.stdout(`${prefix}The run has no leftover marker.\n`);
      return 0;
    }
    let refused = false;
    for (const folder of folders) if (fixOne(io, root, folder)) refused = true;
    return refused ? 1 : 0;
  });
  if (locked.ok) return locked.value;
  io.stderr(`${prefix}${locked.message} cstack fixes a marker only while it holds this lock, so it changed nothing. Run this command again when that process ends.\n`);
  return 1;
}
