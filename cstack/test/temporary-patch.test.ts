import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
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
