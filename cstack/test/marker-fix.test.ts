import { createHash } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { withCommitLock } from "../src/commit-lock.js";
import { readPlan } from "../src/plan/read.js";
import { createRun, runFolder } from "../src/run-state.js";
import { collect, commitPlan, git, makeRepo } from "./helpers/plan-repo.js";

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const approved = readFileSync(new URL("./fixtures/plans/approved.md", import.meta.url), "utf8");
const PLAN = "docs/plans/x.md";
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

/** A repository with a plan and a committed file src/a.ts. */
function repo(): string {
  const dir = realpathSync(makeRepo());
  made.push(dir);
  mkdirSync(join(dir, "src"));
  writeFileSync(join(dir, "src/a.ts"), "original\n");
  writeFileSync(join(dir, "src/b.ts"), "other\n");
  git(dir, "add", "src");
  git(dir, "commit", "-m", "chore: files");
  commitPlan(dir, approved, PLAN);
  createRun(dir, "1", "#1", PLAN, readPlan(approved));
  return dir;
}

const markerFolder = (dir: string) => join(runFolder(dir, "1"), "units", "1", "break-pending");

/** Writes a marker whose break.patch changes src/a.ts to "broken", and applies that patch to the files when asked. */
function leaveMarker(dir: string, o: { apply: boolean; root?: string; fingerprints?: Record<string, string | null> }): string {
  const marker = markerFolder(dir);
  mkdirSync(marker, { recursive: true });
  writeFileSync(join(dir, "src/a.ts"), "broken\n");
  const patch = execFileSync("git", ["diff"], { cwd: dir, encoding: "utf8" });
  writeFileSync(join(marker, "break.patch"), patch);
  if (!o.apply) writeFileSync(join(dir, "src/a.ts"), "original\n");
  const fingerprints = o.fingerprints ?? { "src/a.ts": sha("original\n") };
  writeFileSync(join(marker, "marker.json"), JSON.stringify({ time: new Date().toISOString(), pid: process.pid, root: o.root ?? dir, fingerprints }));
  return marker;
}

async function fix(dir: string, args: string[] = ["--run", "1"], lockWaitMs = 200) {
  const { markerFix } = await import("../src/commands/marker-fix.js");
  const { out, io } = collect();
  const code = await markerFix(args, io, dir, lockWaitMs);
  return { code, ...out };
}

const P = "cstack marker fix: ";

describe("cstack marker fix", () => {
  it("prints one line and exits with 0 when the run has no leftover marker", async () => {
    const dir = repo();
    const r = await fix(dir);
    expect(r).toEqual({ code: 0, stdout: `${P}The run has no leftover marker.\n`, stderr: "" });
    const plan = await fix(dir, ["--plan", PLAN]);
    expect(plan.code).toBe(2);
    expect(plan.stderr).toContain("Usage: cstack marker fix [--run <name>]");
    const bad = await fix(dir, ["--nope"]);
    expect(bad.code).toBe(2);
    expect(bad.stderr).toContain("Usage: cstack marker fix [--run <name>]");
  });

  it("removes a leftover marker whose files are already back", async () => {
    const dir = repo();
    const marker = leaveMarker(dir, { apply: false });
    const r = await fix(dir);
    expect(r).toEqual({ code: 0, stdout: `${P}The files of ${marker} were already back, so cstack removed the marker.\n`, stderr: "" });
    expect(existsSync(marker)).toBe(false);
  });

  it("takes the patch of a leftover marker off the files with git apply -R and removes the marker", async () => {
    const dir = repo();
    const marker = leaveMarker(dir, { apply: true });
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("broken\n");
    const r = await fix(dir);
    expect(r).toEqual({ code: 0, stdout: `${P}cstack took the patch of ${marker} off the files with git apply -R and removed the marker.\n`, stderr: "" });
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("original\n");
    expect(existsSync(marker)).toBe(false);
  });

  it("lists the watched files that still differ after it took the patch off, and removes the marker", async () => {
    const dir = repo();
    const marker = leaveMarker(dir, { apply: true, fingerprints: { "src/a.ts": sha("original\n"), "src/b.ts": sha("other\n") } });
    writeFileSync(join(dir, "src/b.ts"), "changed later\n");
    const r = await fix(dir);
    expect(r.code).toBe(0);
    expect(r.stdout).toBe(
      `${P}cstack took the patch of ${marker} off the files with git apply -R and removed the marker.\nThese files still differ from their state before the patch, because they changed after it:\n  src/b.ts\n`,
    );
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("original\n");
    expect(existsSync(marker)).toBe(false);
  });

  it("refuses a marker of another worktree that still exists, names that worktree and exits with 1", async () => {
    const dir = repo();
    const other = realpathSync(mkdtempSync(join(tmpdir(), "cstack-other-")));
    made.push(other);
    const marker = leaveMarker(dir, { apply: true, root: other });
    const r = await fix(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toBe(`${P}The marker ${marker} belongs to another worktree, ${other}. Run \`cstack marker fix\` in that worktree.\n`);
    expect(existsSync(marker)).toBe(true);
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("broken\n");
  });

  it("changes nothing and exits with 1 while another process holds the commit lock", async () => {
    const dir = repo();
    const marker = leaveMarker(dir, { apply: true });
    const { commitLockPath } = await import("../src/commit-lock.js");
    const locked = await withCommitLock(commitLockPath(dir), 3, 1000, () => fix(dir, ["--run", "1"], 50));
    if (!locked.ok) throw new Error("the test could not take the lock");
    const r = locked.value;
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(`${P}Another unit commit holds the lock: unit 3, process ${process.pid}. cstack fixes a marker only while it holds this lock, so it changed nothing. Run this command again when that process ends.\n`);
    expect(existsSync(marker)).toBe(true);
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("broken\n");
  });

  /** A marker whose patch does not come off, because the files are not as the patch left them. */
  function stuckMarker(dir: string, o: { left?: Record<string, string | null>; created?: boolean }): string {
    const marker = markerFolder(dir);
    mkdirSync(join(marker, "files/src"), { recursive: true });
    writeFileSync(join(marker, "files/src/a.ts"), "original\n");
    writeFileSync(join(dir, "src/a.ts"), "garbage\n");
    const patch = "diff --git a/src/a.ts b/src/a.ts\n--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1 +1 @@\n-original\n+broken\n";
    writeFileSync(join(marker, "break.patch"), patch);
    const fingerprints: Record<string, string | null> = { "src/a.ts": sha("original\n") };
    if (o.created === true) {
      writeFileSync(join(dir, "src/new.ts"), "made by the patch\n");
      fingerprints["src/new.ts"] = null;
    }
    const body = { time: new Date().toISOString(), pid: process.pid, root: dir, fingerprints, ...(o.left === undefined ? {} : { left: o.left }) };
    writeFileSync(join(marker, "marker.json"), JSON.stringify(body));
    return marker;
  }

  it("puts back the files that cstack left when the patch does not come off, and removes the marker", async () => {
    const dir = repo();
    const marker = stuckMarker(dir, { left: { "src/a.ts": sha("garbage\n") } });
    const r = await fix(dir);
    expect(r).toEqual({ code: 0, stdout: `${P}cstack put back these files from ${marker} and removed the marker:\n  src/a.ts\n`, stderr: "" });
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("original\n");
    expect(existsSync(marker)).toBe(false);
  });

  it("deletes a file that the patch created when cstack left it, and removes the marker", async () => {
    const dir = repo();
    const marker = stuckMarker(dir, { created: true, left: { "src/a.ts": sha("garbage\n"), "src/new.ts": sha("made by the patch\n") } });
    const r = await fix(dir);
    expect(r.code).toBe(0);
    expect(r.stdout).toBe(`${P}cstack put back these files from ${marker} and removed the marker:\n  src/a.ts\n  src/new.ts\n`);
    expect(existsSync(join(dir, "src/new.ts"))).toBe(false);
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("original\n");
    expect(existsSync(marker)).toBe(false);
  });

  const refusal = (marker: string, files: string[]) =>
    `${P}cstack cannot put these files back safely from ${marker}, because they changed after cstack left them, or the marker holds no copy of them:\n${files.map((f) => `  ${f}\n`).join("")}No file was changed, and the marker stays. Put these files back as they were before the patch yourself, then run \`cstack marker fix\` again.\n`;

  it("changes no file, keeps the marker and exits with 1 when a file changed after cstack left it", async () => {
    const dir = repo();
    const marker = stuckMarker(dir, { created: true, left: { "src/a.ts": sha("older garbage\n"), "src/new.ts": sha("made by the patch\n") } });
    const r = await fix(dir);
    expect(r).toEqual({ code: 1, stdout: "", stderr: refusal(marker, ["src/a.ts"]) });
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("garbage\n");
    expect(existsSync(join(dir, "src/new.ts"))).toBe(true);
    expect(existsSync(marker)).toBe(true);
  });

  it("changes no file, keeps the marker and exits with 1 when the marker holds no fingerprints of the files as cstack left them", async () => {
    const dir = repo();
    const marker = stuckMarker(dir, {});
    const r = await fix(dir);
    expect(r).toEqual({ code: 1, stdout: "", stderr: refusal(marker, ["src/a.ts"]) });
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("garbage\n");
    expect(existsSync(marker)).toBe(true);
  });

  /** Sets the process id of a marker. */
  function setPid(marker: string, pid: number, root?: string): void {
    const file = join(marker, "marker.json");
    const body = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
    body.pid = pid;
    if (root !== undefined) body.root = root;
    writeFileSync(file, JSON.stringify(body));
  }

  it("fixes a marker of this worktree whose process id now belongs to another program", async () => {
    const dir = repo();
    const marker = leaveMarker(dir, { apply: true });
    const child = spawn("sleep", ["30"], { stdio: "ignore" });
    try {
      setPid(marker, child.pid as number);
      const r = await fix(dir);
      expect(r).toEqual({ code: 0, stdout: `${P}cstack took the patch of ${marker} off the files with git apply -R and removed the marker.\n`, stderr: "" });
      expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("original\n");
      expect(existsSync(marker)).toBe(false);
    } finally {
      child.kill();
    }
  });

  it("removes the marker of a worktree that no longer exists when its process is not running", async () => {
    const dir = repo();
    const marker = leaveMarker(dir, { apply: true });
    const gone = join(tmpdir(), "cstack-vanished-worktree-xyz");
    const dead = spawn("true", [], { stdio: "ignore" });
    await new Promise((resolve) => dead.on("exit", resolve));
    setPid(marker, dead.pid as number, gone);
    const r = await fix(dir);
    expect(r).toEqual({ code: 0, stdout: `${P}The worktree ${gone} of ${marker} no longer exists, so no file can hold its patch, and cstack removed the marker.\n`, stderr: "" });
    expect(existsSync(marker)).toBe(false);
  });
});
