import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { withCommitLock } from "../src/commit-lock.js";
import { runFolder } from "../src/run-state.js";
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
  return dir;
}

const markerFolder = (dir: string) => join(runFolder(dir, PLAN), "units", "1", "break-pending");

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

async function fix(dir: string, args: string[] = ["--plan", PLAN], lockWaitMs = 200) {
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
    const bad = await fix(dir, ["--nope"]);
    expect(bad.code).toBe(2);
    expect(bad.stderr).toContain("Usage: cstack marker fix [--plan <file>]");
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
    const { commitLockPath } = await import("../src/commands/unit-commit.js");
    const locked = await withCommitLock(commitLockPath(dir), 3, 1000, () => fix(dir, ["--plan", PLAN], 50));
    if (!locked.ok) throw new Error("the test could not take the lock");
    const r = locked.value;
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(`${P}Another unit commit holds the lock: unit 3, process ${process.pid}. cstack fixes a marker only while it holds this lock, so it changed nothing. Run this command again when that process ends.\n`);
    expect(existsSync(marker)).toBe(true);
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("broken\n");
  });
});
