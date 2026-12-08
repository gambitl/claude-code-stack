import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { withCommitLock } from "../commit-lock.js";
import type { Io } from "../io.js";
import { locatePlan } from "../plan/locate.js";
import { runFolder } from "../run-state.js";
import { differingFiles, fileList, markerState, markersOfRun } from "../temporary-patch.js";
import { failWith } from "./errors.js";
import { commitLockPath, DEFAULT_LOCK_WAIT_MS } from "./unit-commit.js";

const USAGE = "Usage: cstack marker fix [--plan <file>]";
const prefix = "cstack marker fix: ";

const git = (root: string, args: string[]) => spawnSync("git", args, { cwd: root, encoding: "utf8" });

/** The fingerprints that a marker holds, or undefined. */
function fingerprintsOf(folder: string): Record<string, string | null> | undefined {
  try {
    const body: unknown = JSON.parse(readFileSync(join(folder, "marker.json"), "utf8"));
    const prints = (body as { fingerprints?: unknown } | null)?.fingerprints;
    return prints !== null && typeof prints === "object" ? (prints as Record<string, string | null>) : undefined;
  } catch {
    return undefined;
  }
}

/** Handles one marker under the lock. Returns true when it refused the marker. */
function fixOne(io: Io, root: string, folder: string): boolean {
  const state = markerState(folder, root);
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
    io.stderr(`${prefix}The patch of ${folder} does not come off the files with git apply -R. No file was changed, and the marker stays.\n`);
    return true;
  }
  const prints = fingerprintsOf(folder);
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
