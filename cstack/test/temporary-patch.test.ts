import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { unitFileHashes } from "../src/unit-test-runs.js";

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});
const temp = (): string => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "tp-")));
  made.push(dir);
  return dir;
};
const load = async () => import("../src/temporary-patch.js");
const put = (path: string, text: string): void => {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
};

// Makes a root with one watched file and a marker folder with the given marker.json fields.
const setup = (fields: Record<string, unknown> | "invalid" | "none") => {
  const root = temp();
  const runDir = temp();
  put(join(root, "src/a.ts"), "original\n");
  const folder = join(runDir, "units/1/break-pending");
  mkdirSync(folder, { recursive: true });
  if (fields === "invalid") writeFileSync(join(folder, "marker.json"), "{not json");
  else if (fields !== "none") writeFileSync(join(folder, "marker.json"), JSON.stringify(fields));
  return { root, runDir, folder };
};
const prints = (root: string) => unitFileHashes(root, ["src/a.ts"]);

describe("the markers of a run", () => {
  it("lists the folders that end with -pending in the unit folders and in the run folder", async () => {
    const { markersOfRun } = await load();
    const runDir = temp();
    for (const name of ["units/10/break-pending", "units/2/b-pending", "units/2/a-pending", "units/2/other", "publish-pending", "x"]) {
      mkdirSync(join(runDir, name), { recursive: true });
    }
    expect(markersOfRun(runDir)).toEqual([
      join(runDir, "units/2/a-pending"),
      join(runDir, "units/2/b-pending"),
      join(runDir, "units/10/break-pending"),
      join(runDir, "publish-pending"),
    ]);
    expect(markersOfRun(join(runDir, "missing"))).toEqual([]);
  });
});

describe("the state of a marker", () => {
  it("says back when every watched file matches its fingerprint", async () => {
    const { markerState } = await load();
    const one = setup({ fingerprints: {} });
    writeFileSync(join(one.folder, "marker.json"), JSON.stringify({ fingerprints: prints(one.root) }));
    expect(markerState(one.folder, one.root)).toEqual({ state: "back" });
  });

  it("lists the files that differ from their fingerprints", async () => {
    const { markerState } = await load();
    const a = setup({});
    writeFileSync(join(a.folder, "marker.json"), JSON.stringify({ fingerprints: prints(a.root) }));
    put(join(a.root, "src/a.ts"), "patched\n");
    expect(markerState(a.folder, a.root)).toEqual({ state: "not back", files: ["src/a.ts"] });
  });

  it("says running while the process that wrote it still runs", async () => {
    const { markerState } = await load();
    const child = spawn("sleep", ["30"], { stdio: "ignore" });
    try {
      const a = setup({});
      writeFileSync(join(a.folder, "marker.json"), JSON.stringify({ pid: child.pid, root: a.root, fingerprints: prints(a.root) }));
      expect(markerState(a.folder, a.root)).toEqual({ state: "running", pid: child.pid });
    } finally {
      child.kill();
    }
  });

  it("counts the current process as ended", async () => {
    const { markerState } = await load();
    const a = setup({});
    writeFileSync(join(a.folder, "marker.json"), JSON.stringify({ pid: process.pid, root: a.root, fingerprints: prints(a.root) }));
    expect(markerState(a.folder, a.root)).toEqual({ state: "back" });
  });

  it("says another worktree when the marker names another root", async () => {
    const { markerState } = await load();
    const a = setup({});
    const other = temp();
    writeFileSync(join(a.folder, "marker.json"), JSON.stringify({ root: other, fingerprints: prints(a.root) }));
    expect(markerState(a.folder, a.root)).toEqual({ state: "another worktree", root: other });
    writeFileSync(join(a.folder, "marker.json"), JSON.stringify({ root: join(other, "gone"), fingerprints: {} }));
    expect(markerState(a.folder, a.root)).toEqual({ state: "another worktree", root: join(other, "gone") });
  });

  it("counts a folder without marker.json as back", async () => {
    const { markerState } = await load();
    const a = setup("none");
    expect(markerState(a.folder, a.root)).toEqual({ state: "back" });
  });

  it("checks a marker without fingerprints against its copies", async () => {
    const { markerState } = await load();
    for (const fields of ["invalid", { time: "t", files: ["src/a.ts"] }] as const) {
      const a = setup(fields);
      put(join(a.folder, "files/src/a.ts"), "original\n");
      expect(markerState(a.folder, a.root)).toEqual({ state: "back" });
      put(join(a.root, "src/a.ts"), "patched\n");
      expect(markerState(a.folder, a.root)).toEqual({ state: "not back", files: ["src/a.ts"] });
      rmSync(join(a.root, "src/a.ts"));
      expect(markerState(a.folder, a.root)).toEqual({ state: "not back", files: ["src/a.ts"] });
    }
  });
});

describe("the check of the markers", () => {
  const capture = () => {
    const out = { stdout: "", stderr: "" };
    return { out, io: { stdout: (t: string) => (out.stdout += t), stderr: (t: string) => (out.stderr += t) } };
  };
  const withPrints = (a: { root: string; folder: string }, extra: Record<string, unknown> = {}) =>
    writeFileSync(join(a.folder, "marker.json"), JSON.stringify({ fingerprints: prints(a.root), ...extra }));
  const advice = (m: string) => `\`git apply -R --recount ${m}/break.patch\` from the root of the repository, or copy the files back from ${m}/files.`;

  it("removes a marker whose files are back, says so on standard output, and goes on", async () => {
    const { refuseForMarkers } = await load();
    const a = setup({});
    withPrints(a);
    const { out, io } = capture();
    expect(refuseForMarkers(io, "cstack unit green: ", a.root, a.runDir)).toBeUndefined();
    expect(out).toEqual({
      stdout: "cstack unit green: An earlier break of unit 1 did not finish, but the files of the unit match its saved passing run, so cstack removed its marker.\n",
      stderr: "",
    });
    expect(existsSync(a.folder)).toBe(false);
  });

  it("refuses a marker whose files differ, with the advice to put them back", async () => {
    const { refuseForMarkers } = await load();
    const a = setup({});
    withPrints(a);
    put(join(a.root, "src/a.ts"), "patched\n");
    const { out, io } = capture();
    expect(refuseForMarkers(io, "cstack unit red: ", a.root, a.runDir)).toBe(1);
    expect(out.stdout).toBe("");
    expect(out.stderr).toContain(
      `cstack unit red: An earlier break of unit 1 did not finish, and these files of the unit differ from its saved passing run:\n  src/a.ts\nIts patch may still be on disk. Remove it with ${advice(a.folder)}`,
    );
    expect(existsSync(a.folder)).toBe(true);
  });

  it("refuses a marker whose process still runs, keeps it, and says how to check the process", async () => {
    const { refuseForMarkers } = await load();
    const child = spawn("sleep", ["30"], { stdio: "ignore" });
    try {
      const a = setup({});
      withPrints(a, { pid: child.pid, root: a.root });
      const { out, io } = capture();
      expect(refuseForMarkers(io, "cstack unit green: ", a.root, a.runDir)).toBe(1);
      expect(out.stderr).toBe(
        `cstack unit green: Process ${child.pid} is running a break of unit 1 right now, so its patch may be on the files. Wait until it ends. To see whether it still runs, use \`ps -p ${child.pid}\`. If that process is not cstack, put the files back: remove the patch with ${advice(a.folder)} When the files are right, you may delete the folder ${a.folder} yourself. Then run this command again.\n`,
      );
      expect(existsSync(a.folder)).toBe(true);
    } finally {
      child.kill();
    }
  });

  it("refuses a marker of another worktree, keeps it, and names that worktree", async () => {
    const { refuseForMarkers } = await load();
    const a = setup({});
    const other = temp();
    withPrints(a, { root: other });
    const { out, io } = capture();
    expect(refuseForMarkers(io, "cstack publish: ", a.root, a.runDir)).toBe(1);
    expect(out.stderr).toBe(
      `cstack publish: An earlier break of unit 1 did not finish in another worktree, ${other}, so its patch may still be on the files there. Run this command in that worktree, or put the files back there: remove the patch with \`git apply -R --recount ${a.folder}/break.patch\` from the root of that worktree, or copy the files back from ${a.folder}/files. When the files are right, you may delete the folder ${a.folder} yourself. Then run this command again.\n`,
    );
    expect(existsSync(a.folder)).toBe(true);
  });

  it("warns about a marker whose files differ, goes on, and removes no marker", async () => {
    const { warnForMarkers } = await load();
    const a = setup({});
    withPrints(a);
    put(join(a.root, "src/a.ts"), "patched\n");
    const back = join(a.runDir, "units/2/break-pending");
    mkdirSync(back, { recursive: true });
    const { out, io } = capture();
    expect(warnForMarkers(io, "cstack plan status: ", a.root, a.runDir)).toBeUndefined();
    expect(out.stdout).toBe("");
    expect(out.stderr).toBe(
      `cstack plan status: Warning: An earlier break of unit 1 did not finish, and these files of the unit differ from its saved passing run:\n  src/a.ts\nIts patch may still be on disk. Remove it with ${advice(a.folder)} When the files are right, you may delete the folder ${a.folder} yourself.\n`,
    );
    expect(existsSync(back)).toBe(true);
    expect(existsSync(a.folder)).toBe(true);
  });

  it("words a marker of the run folder as a temporary patch", async () => {
    const { reviewMarkers } = await load();
    const a = setup({});
    const folder = join(a.runDir, "publish-pending");
    mkdirSync(folder);
    writeFileSync(join(folder, "marker.json"), JSON.stringify({ fingerprints: prints(a.root) }));
    put(join(a.root, "src/a.ts"), "patched\n");
    rmSync(a.folder, { recursive: true });
    const review = reviewMarkers(a.root, a.runDir, false);
    expect(review.others.map((o) => o.text)).toEqual([
      `An earlier temporary patch did not finish, and these files differ from their state before the patch:\n  src/a.ts\nIts patch may still be on disk. Remove it with ${advice(folder)}`,
    ]);
    expect(review.others[0]?.folder).toBe(folder);
    rmSync(join(folder, "marker.json"));
    put(join(a.root, "src/a.ts"), "original\n");
    expect(reviewMarkers(a.root, a.runDir, false).back.map((b) => b.text)).toEqual([
      "An earlier temporary patch did not finish, but the files match their state before the patch, so cstack removed its marker.",
    ]);
    expect(existsSync(folder)).toBe(true);
  });

  it("ends the refusal of its own marker whose files differ with the words of today", async () => {
    const { refuseForMarkers } = await load();
    const a = setup({});
    withPrints(a);
    put(join(a.root, "src/a.ts"), "patched\n");
    const other = join(a.runDir, "units/2/break-pending");
    mkdirSync(other, { recursive: true });
    writeFileSync(join(other, "marker.json"), JSON.stringify({ root: temp(), fingerprints: {} }));
    const { out, io } = capture();
    expect(refuseForMarkers(io, "cstack unit break: ", a.root, a.runDir, a.folder)).toBe(1);
    expect(out.stderr).toContain(`${advice(a.folder)} Then run this command again. Nothing was applied.\n`);
    expect(out.stderr).toContain(`you may delete the folder ${other} yourself. Then run this command again. Nothing was applied.\n`);
    expect(out.stderr).not.toContain(`delete the folder ${a.folder}`);
  });

  it("tells how to delete the folder of its own marker whose process still runs", async () => {
    const { refuseForMarkers } = await load();
    const child = spawn("sleep", ["30"], { stdio: "ignore" });
    try {
      const a = setup({});
      withPrints(a, { pid: child.pid });
      const { out, io } = capture();
      expect(refuseForMarkers(io, "cstack unit break: ", a.root, a.runDir, a.folder)).toBe(1);
      expect(out.stderr).toContain(`you may delete the folder ${a.folder} yourself. Then run this command again. Nothing was applied.\n`);
    } finally {
      child.kill();
    }
  });
});
