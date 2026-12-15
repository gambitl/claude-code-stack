import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { unitFileHashes } from "../src/temporary-patch.js";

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
  const advice = (m: string) => `Run \`cstack marker fix\`, which puts the files back and removes the marker ${m}.`;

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
      `cstack unit red: An earlier break of unit 1 did not finish, and these files of the unit differ from its saved passing run:\n  src/a.ts\nIts patch may still be on disk. ${advice(a.folder)} Then run this command again.\n`,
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
        `cstack unit green: Process ${child.pid} is running a break of unit 1 right now, so its patch may be on the files. Wait until it ends. To see whether it still runs, use \`ps -p ${child.pid}\`. If that process is not cstack, run \`cstack marker fix\`, which puts the files back and removes the marker ${a.folder}. Then run this command again.\n`,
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
      `cstack publish: An earlier break of unit 1 did not finish in another worktree, ${other}, so its patch may still be on the files there. Run \`cstack marker fix\` in that worktree, which puts the files back and removes the marker ${a.folder}. If that worktree no longer exists, run \`cstack marker fix\` here. Then run this command again.\n`,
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
      `cstack plan status: Warning: An earlier break of unit 1 did not finish, and these files of the unit differ from its saved passing run:\n  src/a.ts\nIts patch may still be on disk. ${advice(a.folder)}\n`,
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
      `An earlier temporary patch did not finish, and these files differ from their state before the patch:\n  src/a.ts\nIts patch may still be on disk. ${advice(folder)}`,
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
    expect(out.stderr).toContain(`removes the marker ${other}. If that worktree no longer exists, run \`cstack marker fix\` here. Then run this command again. Nothing was applied.\n`);
    expect(out.stderr).not.toContain("delete the folder");
  });

  it("names cstack marker fix, and not the deletion of the folder, for its own marker whose process still runs", async () => {
    const { refuseForMarkers } = await load();
    const child = spawn("sleep", ["30"], { stdio: "ignore" });
    try {
      const a = setup({});
      withPrints(a, { pid: child.pid });
      const { out, io } = capture();
      expect(refuseForMarkers(io, "cstack unit break: ", a.root, a.runDir, a.folder)).toBe(1);
      expect(out.stderr).toContain(`removes the marker ${a.folder}. Then run this command again. Nothing was applied.\n`);
      expect(out.stderr).not.toContain("delete the folder");
    } finally {
      child.kill();
    }
  });
});

describe("the temporary patch", () => {
  const PATCH = "--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1 +1 @@\n-original\n+patched\n";
  const git = (root: string, ...args: string[]) => spawnSync("git", args, { cwd: root, encoding: "utf8" });
  // Makes a git repository with two watched files, an empty run folder and a place for what the fake test leaves.
  const repo = () => {
    const root = temp();
    git(root, "init", "-q");
    put(join(root, "src/a.ts"), "original\n");
    put(join(root, "src/b.ts"), "other\n");
    return { root, runDir: temp(), out: temp() };
  };
  const options = (
    r: { root: string; runDir: string; out: string },
    script: string,
    over: Record<string, unknown> = {},
  ) => {
    const out = { stdout: "", stderr: "" };
    const marker = join(r.runDir, "units/1/break-pending");
    return {
      out,
      marker,
      options: {
        root: r.root,
        runDir: r.runDir,
        marker,
        patch: Buffer.from(PATCH),
        patchFiles: ["src/a.ts"],
        watched: ["src/a.ts", "src/b.ts"],
        test: { script, testFile: "t.test.ts", timeoutMs: 60_000, report: false },
        lock: { path: join(r.root, ".git/cstack/unit-commit.lock"), number: 1, waitMs: 50 },
        info: { criterion: 1 },
        io: { stdout: (t: string) => (out.stdout += t), stderr: (t: string) => (out.stderr += t) },
        prefix: "tp: ",
        words: { stoppedBack: "stopped, files back.", notBack: (m: string, files: string[]) => `not back in ${m}: ${files.join(",")}\n` },
        ...over,
      },
    };
  };

  it("applies the patch, runs the tests and puts every file back with the same fingerprint", async () => {
    const { runTemporaryPatch } = await load();
    const r = repo();
    const before = unitFileHashes(r.root, ["src/a.ts", "src/b.ts"]);
    const o = options(r, `cat src/a.ts > ${r.out}/seen.txt; echo ran-the-tests`, { afterBack: () => "after" });
    const result = await runTemporaryPatch(o.options);
    expect(result).toMatchObject({ kind: "back", value: "after" });
    expect(readFileSync(join(r.out, "seen.txt"), "utf8")).toBe("patched\n");
    expect(o.out.stdout).toContain("ran-the-tests");
    expect(unitFileHashes(r.root, ["src/a.ts", "src/b.ts"])).toEqual(before);
    expect(existsSync(o.marker)).toBe(false);
  });

  it("returns the files that are not back and keeps the marker when the patch cannot be removed", async () => {
    const { runTemporaryPatch } = await load();
    const r = repo();
    const o = options(r, "echo tamper >> src/b.ts; echo tamper >> src/a.ts");
    const result = await runTemporaryPatch(o.options);
    expect(result).toMatchObject({ kind: "not back", files: ["src/a.ts", "src/b.ts"] });
    expect(o.out.stderr).toContain("tp: git apply -R says: ");
    expect(o.out.stderr).toContain(`tp: not back in ${o.marker}: src/a.ts,src/b.ts\n`);
    expect(existsSync(join(o.marker, "marker.json"))).toBe(true);
    expect(readFileSync(join(r.root, "src/b.ts"), "utf8")).toBe("other\ntamper\n");
  });

  it("puts the files back when the process is stopped during the test run", async () => {
    const r = repo();
    const o = options(r, `touch ${r.root}/.git/sleeping; sleep 30`);
    const source = new URL("../src/temporary-patch.ts", import.meta.url).href;
    const hookPath = join(r.out, "hook.mjs");
    writeFileSync(hookPath, `
      import { transformWithOxc } from ${JSON.stringify(import.meta.resolve("vite"))};
      import { readFileSync } from "node:fs";
      export async function resolve(s, c, next) {
        try { return await next(s, c); } catch (e) { if (s.endsWith(".js")) return next(s.slice(0, -3) + ".ts", c); throw e; }
      }
      export async function load(url, c, next) {
        if (!url.endsWith(".ts")) return next(url, c);
        const out = await transformWithOxc(readFileSync(new URL(url), "utf8"), new URL(url).pathname);
        return { format: "module", shortCircuit: true, source: out.code };
      }
    `);
    const { io: _io, ...plain } = o.options;
    const script = `
      import { register } from "node:module";
      register(${JSON.stringify(pathToFileURL(hookPath).href)});
      const { runTemporaryPatch } = await import(${JSON.stringify(source)});
      const o = JSON.parse(process.argv[1]);
      o.patch = Buffer.from(o.patch);
      o.words = { stoppedBack: "stopped, files back.", notBack: (m, f) => "not back " + f.join(",") + "\\n" };
      o.io = { stdout() {}, stderr: (t) => process.stderr.write(t) };
      await runTemporaryPatch(o);
    `;
    const child = spawn(process.execPath, ["--input-type=module", "-e", script, JSON.stringify(plain)], { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (d) => (stderr += d));
    const ended = new Promise<string | null>((resolve) => child.on("exit", (_c, signal) => resolve(signal)));
    for (let i = 0; i < 400 && !existsSync(join(r.root, ".git/sleeping")); i++) await new Promise((x) => setTimeout(x, 50));
    expect(readFileSync(join(r.root, "src/a.ts"), "utf8")).toBe("patched\n");
    child.kill("SIGTERM");
    expect(await ended).toBe("SIGTERM");
    expect(stderr).toContain("tp: stopped, files back.\n");
    expect(readFileSync(join(r.root, "src/a.ts"), "utf8")).toBe("original\n");
    expect(existsSync(o.marker)).toBe(false);
  }, 30_000);

  it("writes marker.json with the process, the worktree and the fingerprints before it applies the patch", async () => {
    const { runTemporaryPatch } = await load();
    const r = repo();
    const before = unitFileHashes(r.root, ["src/a.ts", "src/b.ts"]);
    const o = options(r, `cp -R ${join(r.runDir, "units/1/break-pending")} ${r.out}/seen; ls ${r.runDir}/units/1 > ${r.out}/siblings.txt; cat src/a.ts > ${r.out}/a.txt`);
    await runTemporaryPatch(o.options);
    const body = JSON.parse(readFileSync(join(r.out, "seen/marker.json"), "utf8"));
    expect(body).toMatchObject({ pid: process.pid, root: r.root, fingerprints: before, criterion: 1 });
    expect(typeof body.time).toBe("string");
    expect(readFileSync(join(r.out, "seen/files/src/a.ts"), "utf8")).toBe("original\n");
    expect(readFileSync(join(r.out, "seen/break.patch"), "utf8")).toBe(PATCH);
    expect(readFileSync(join(r.out, "a.txt"), "utf8")).toBe("patched\n");
    expect(readFileSync(join(r.out, "siblings.txt"), "utf8")).toBe("break-pending\n");
  });

  it("copies every watched file into the marker, not only the files of the patch", async () => {
    const { runTemporaryPatch } = await load();
    const r = repo();
    const o = options(r, `cp -R ${join(r.runDir, "units/1/break-pending")} ${r.out}/seen`);
    await runTemporaryPatch(o.options);
    expect(readFileSync(join(r.out, "seen/files/src/a.ts"), "utf8")).toBe("original\n");
    expect(readFileSync(join(r.out, "seen/files/src/b.ts"), "utf8")).toBe("other\n");
  });

  it("records in marker.json the fingerprints of the watched files as it leaves them when they are not back", async () => {
    const { runTemporaryPatch } = await load();
    const r = repo();
    const o = options(r, "echo tamper >> src/b.ts; echo tamper >> src/a.ts");
    const result = await runTemporaryPatch(o.options);
    expect(result).toMatchObject({ kind: "not back" });
    const body = JSON.parse(readFileSync(join(o.marker, "marker.json"), "utf8"));
    expect(body.left).toEqual(unitFileHashes(r.root, ["src/a.ts", "src/b.ts"]));
    expect(body.fingerprints).not.toEqual(body.left);
  });

  it("records the fingerprints as it leaves them when it is stopped and the files are not back", async () => {
    const r = repo();
    const o = options(r, `echo tamper >> src/b.ts; touch ${r.root}/.git/sleeping; sleep 30`);
    const source = new URL("../src/temporary-patch.ts", import.meta.url).href;
    const hookPath = join(r.out, "hook.mjs");
    writeFileSync(hookPath, `
      import { transformWithOxc } from ${JSON.stringify(import.meta.resolve("vite"))};
      import { readFileSync } from "node:fs";
      export async function resolve(s, c, next) {
        try { return await next(s, c); } catch (e) { if (s.endsWith(".js")) return next(s.slice(0, -3) + ".ts", c); throw e; }
      }
      export async function load(url, c, next) {
        if (!url.endsWith(".ts")) return next(url, c);
        const out = await transformWithOxc(readFileSync(new URL(url), "utf8"), new URL(url).pathname);
        return { format: "module", shortCircuit: true, source: out.code };
      }
    `);
    const { io: _io, ...plain } = o.options;
    const script = `
      import { register } from "node:module";
      register(${JSON.stringify(pathToFileURL(hookPath).href)});
      const { runTemporaryPatch } = await import(${JSON.stringify(source)});
      const o = JSON.parse(process.argv[1]);
      o.patch = Buffer.from(o.patch);
      o.words = { stoppedBack: "stopped, files back.", notBack: (m, f) => "not back " + f.join(",") + "\\n" };
      o.io = { stdout() {}, stderr: (t) => process.stderr.write(t) };
      await runTemporaryPatch(o);
    `;
    const child = spawn(process.execPath, ["--input-type=module", "-e", script, JSON.stringify(plain)], { stdio: ["ignore", "ignore", "pipe"] });
    const ended = new Promise<string | null>((resolve) => child.on("exit", (_c, signal) => resolve(signal)));
    for (let i = 0; i < 400 && !existsSync(join(r.root, ".git/sleeping")); i++) await new Promise((x) => setTimeout(x, 50));
    child.kill("SIGTERM");
    expect(await ended).toBe("SIGTERM");
    expect(readFileSync(join(r.root, "src/a.ts"), "utf8")).toBe("original\n");
    const body = JSON.parse(readFileSync(join(o.marker, "marker.json"), "utf8"));
    expect(body.left).toEqual(unitFileHashes(r.root, ["src/a.ts", "src/b.ts"]));
    expect(body.left["src/b.ts"]).not.toEqual(body.fingerprints["src/b.ts"]);
  }, 30_000);

  it("keeps its marker in the run folder when the caller places it there", async () => {
    const { runTemporaryPatch } = await load();
    const r = repo();
    const marker = join(r.runDir, "publish-pending");
    const o = options(r, `test -f ${marker}/marker.json && echo found > ${r.out}/found.txt`, { marker });
    const result = await runTemporaryPatch(o.options);
    expect(result).toMatchObject({ kind: "back" });
    expect(readFileSync(join(r.out, "found.txt"), "utf8")).toBe("found\n");
    expect(existsSync(marker)).toBe(false);
    expect(existsSync(join(r.runDir, "units"))).toBe(false);
  });

  it("applies nothing while another marker of the run differs", async () => {
    const { runTemporaryPatch } = await load();
    const r = repo();
    const other = join(r.runDir, "units/2/break-pending");
    mkdirSync(other, { recursive: true });
    writeFileSync(join(other, "marker.json"), JSON.stringify({ root: r.root, fingerprints: { "src/b.ts": "0".repeat(64) } }));
    const o = options(r, `echo ran > ${r.out}/ran.txt`);
    const result = await runTemporaryPatch(o.options);
    expect(result).toEqual({ kind: "stopped", code: 1 });
    expect(o.out.stderr).toContain(other);
    expect(o.out.stderr.startsWith("tp: ")).toBe(true);
    expect(existsSync(join(r.out, "ran.txt"))).toBe(false);
    expect(existsSync(o.marker)).toBe(false);
    expect(readFileSync(join(r.root, "src/a.ts"), "utf8")).toBe("original\n");
    expect(existsSync(join(other, "marker.json"))).toBe(true);
  });
});

describe("the removal of the leftover markers", () => {
  it("removes a leftover marker whose files are back when no break runs, and returns its text", async () => {
    const { reviewMarkersTakingLock } = await load();
    const a = setup({});
    writeFileSync(join(a.folder, "marker.json"), JSON.stringify({ fingerprints: prints(a.root) }));
    const result = await reviewMarkersTakingLock(a.root, a.runDir, { path: join(a.runDir, "lock"), number: 1, waitMs: 0 });
    expect(result.others).toEqual([]);
    expect(result.back.map((m) => m.text)).toEqual([
      "An earlier break of unit 1 did not finish, but the files of the unit match its saved passing run, so cstack removed its marker.",
    ]);
    expect(existsSync(a.folder)).toBe(false);
  });
  it("keeps the new marker of a break that replaces a leftover marker between the check and the removal", async () => {
    const { reviewMarkersTakingLock } = await load();
    const a = setup({});
    writeFileSync(join(a.folder, "marker.json"), JSON.stringify({ fingerprints: prints(a.root) }));
    const child = spawn("sleep", ["30"], { stdio: "ignore" });
    try {
      let replaced = false;
      const afterRead = (folder: string) => {
        if (replaced) return;
        replaced = true;
        rmSync(folder, { recursive: true, force: true });
        mkdirSync(folder, { recursive: true });
        writeFileSync(join(folder, "marker.json"), JSON.stringify({ pid: child.pid, root: a.root, fingerprints: prints(a.root) }));
      };
      const result = await reviewMarkersTakingLock(a.root, a.runDir, { path: join(a.runDir, "lock"), number: 1, waitMs: 0 }, afterRead);
      const body = JSON.parse(readFileSync(join(a.folder, "marker.json"), "utf8")) as { pid: number };
      expect(body.pid).toBe(child.pid);
      expect(result.back).toEqual([]);
      expect(result.others.map((m) => m.state)).toEqual(["running"]);
    } finally {
      child.kill();
    }
  });

  it("removes nothing and returns the message of the lock while another process holds the commit lock", async () => {
    const { reviewMarkersTakingLock } = await load();
    const a = setup({});
    writeFileSync(join(a.folder, "marker.json"), JSON.stringify({ fingerprints: prints(a.root) }));
    const child = spawn("sleep", ["30"], { stdio: "ignore" });
    try {
      const path = join(a.runDir, "lock");
      writeFileSync(path, JSON.stringify({ unit: 7, pid: child.pid, time: new Date().toISOString() }));
      const result = await reviewMarkersTakingLock(a.root, a.runDir, { path, number: 1, waitMs: 300 });
      expect(existsSync(a.folder)).toBe(true);
      expect(result.back).toEqual([]);
      expect(result.lockMessage).toBe(`Another unit commit holds the lock: unit 7, process ${child.pid}.`);
    } finally {
      child.kill();
    }
  });
});

describe("the words of a leftover marker", () => {
  const capture = () => {
    const out = { stdout: "", stderr: "" };
    return { out, io: { stdout: (t: string) => (out.stdout += t), stderr: (t: string) => (out.stderr += t) } };
  };
  const withPrints = (a: { root: string; folder: string }, extra: Record<string, unknown> = {}) =>
    writeFileSync(join(a.folder, "marker.json"), JSON.stringify({ fingerprints: prints(a.root), ...extra }));
  const fix = "`cstack marker fix`";
  const noOldAdvice = (text: string) => {
    expect(text).not.toContain("git apply -R");
    expect(text).not.toContain("copy the files back");
    expect(text).not.toContain("delete the folder");
  };

  it("names cstack marker fix and the marker folder for a marker whose files differ, and never git apply -R or the files of the marker", async () => {
    const { refuseForMarkers } = await load();
    const a = setup({});
    withPrints(a);
    put(join(a.root, "src/a.ts"), "patched\n");
    const { out, io } = capture();
    expect(refuseForMarkers(io, "cstack unit red: ", a.root, a.runDir)).toBe(1);
    expect(out.stderr).toContain(`Run ${fix}, which puts the files back and removes the marker ${a.folder}.`);
    noOldAdvice(out.stderr);
    expect(out.stderr).not.toContain(`${a.folder}/files`);
  });

  it("names cstack marker fix for a marker whose process runs, and never git apply -R or the files of the marker", async () => {
    const { refuseForMarkers } = await load();
    const child = spawn("sleep", ["30"], { stdio: "ignore" });
    try {
      const a = setup({});
      withPrints(a, { pid: child.pid, root: a.root });
      const { out, io } = capture();
      expect(refuseForMarkers(io, "cstack unit green: ", a.root, a.runDir)).toBe(1);
      expect(out.stderr).toContain(`run ${fix}, which puts the files back and removes the marker ${a.folder}.`);
      noOldAdvice(out.stderr);
      expect(out.stderr).not.toContain(`${a.folder}/files`);
    } finally {
      child.kill();
    }
  });

  it("names cstack marker fix in that worktree for a marker of another worktree, and never git apply -R or the files of the marker", async () => {
    const { refuseForMarkers } = await load();
    const a = setup({});
    const other = temp();
    withPrints(a, { root: other });
    const { out, io } = capture();
    expect(refuseForMarkers(io, "cstack publish: ", a.root, a.runDir)).toBe(1);
    expect(out.stderr).toContain(`Run ${fix} in that worktree, which puts the files back and removes the marker ${a.folder}.`);
    noOldAdvice(out.stderr);
    expect(out.stderr).not.toContain(`${a.folder}/files`);
  });

  it("ends a refusal and a warning without the advice to delete the marker folder", async () => {
    const { refuseForMarkers, warnForMarkers } = await load();
    const a = setup({});
    withPrints(a);
    put(join(a.root, "src/a.ts"), "patched\n");
    const refusal = capture();
    expect(refuseForMarkers(refusal.io, "x: ", a.root, a.runDir)).toBe(1);
    expect(refusal.out.stderr.endsWith(" Then run this command again.\n")).toBe(true);
    const warning = capture();
    warnForMarkers(warning.io, "x: ", a.root, a.runDir);
    expect(warning.out.stderr).toContain(`Run ${fix}`);
    expect(warning.out.stderr.endsWith(`removes the marker ${a.folder}.\n`)).toBe(true);
    noOldAdvice(refusal.out.stderr + warning.out.stderr);
  });
});

describe("the time limit of git apply", () => {
  const PATCH = "--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1 +1 @@\n-original\n+patched\n";
  const git = (root: string, ...args: string[]) => spawnSync("git", args, { cwd: root, encoding: "utf8" });
  const repo = () => {
    const root = temp();
    git(root, "init", "-q");
    put(join(root, "src/a.ts"), "original\n");
    put(join(root, "src/b.ts"), "other\n");
    return { root, runDir: temp(), out: temp() };
  };
  const options = (r: { root: string; runDir: string; out: string }) => {
    const out = { stdout: "", stderr: "" };
    const marker = join(r.runDir, "units/1/break-pending");
    return {
      out,
      marker,
      options: {
        root: r.root,
        runDir: r.runDir,
        marker,
        patch: Buffer.from(PATCH),
        patchFiles: ["src/a.ts"],
        watched: ["src/a.ts", "src/b.ts"],
        test: { script: `touch ${r.out}/ran`, testFile: "t.test.ts", timeoutMs: 60_000, report: false },
        lock: { path: join(r.root, ".git", "cstack", "unit-commit.lock"), number: 1, waitMs: 50 },
        info: { criterion: 1 },
        io: { stdout: (t: string) => (out.stdout += t), stderr: (t: string) => (out.stderr += t) },
        prefix: "tp: ",
        words: { stoppedBack: "stopped, files back.", notBack: (m: string, files: string[]) => `not back in ${m}: ${files.join(",")}\n` },
        gitTimeoutMs: 500,
      },
    };
  };
  // Puts a fake git first in PATH. Its body runs first, and the fake ends by starting the real git.
  const withFakeGit = async (body: (real: string) => string, run: () => Promise<void>) => {
    const dir = temp();
    const real = spawnSync("/bin/sh", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim();
    writeFileSync(join(dir, "git"), `#!/bin/sh\n${body(real)}\nexec '${real}' "$@"\n`, { mode: 0o755 });
    vi.stubEnv("PATH", `${dir}:${process.env.PATH ?? ""}`);
    try {
      await run();
    } finally {
      vi.unstubAllEnvs();
    }
  };
  const sleepOn = (second: string) => () => `if [ "$1" = apply ] && [ "$2" = ${second} ]; then exec sleep 10; fi`;

  it("stops a git apply --check that does not end, removes the marker and leaves every file as it was", { timeout: 30_000 }, async () => {
    const { runTemporaryPatch } = await load();
    const r = repo();
    const before = unitFileHashes(r.root, ["src/a.ts", "src/b.ts"]);
    const o = options(r);
    await withFakeGit(sleepOn("--check"), async () => {
      const started = Date.now();
      const result = await runTemporaryPatch(o.options);
      expect(Date.now() - started).toBeLessThan(5000);
      expect(result).toEqual({ kind: "timed out", says: "`git apply --check` did not end within 0.5 seconds, so cstack stopped it." });
    });
    expect(unitFileHashes(r.root, ["src/a.ts", "src/b.ts"])).toEqual(before);
    expect(existsSync(o.marker)).toBe(false);
    expect(existsSync(join(r.out, "ran"))).toBe(false);
  });

  it("stops a git apply that does not end, puts the files back and removes the marker", { timeout: 30_000 }, async () => {
    const { runTemporaryPatch } = await load();
    const r = repo();
    const o = options(r);
    await withFakeGit(
      (real) => `if [ "$1" = apply ] && [ "$2" = --recount ]; then '${real}' "$@"; exec sleep 10; fi`,
      async () => {
        const result = await runTemporaryPatch(o.options);
        expect(result).toEqual({ kind: "timed out", says: "`git apply` did not end within 0.5 seconds, so cstack stopped it." });
      },
    );
    expect(readFileSync(join(r.root, "src/a.ts"), "utf8")).toBe("original\n");
    expect(existsSync(o.marker)).toBe(false);
    expect(existsSync(join(r.out, "ran"))).toBe(false);
  });

  it("stops a git apply -R that does not end and keeps the marker with the fingerprints as left", { timeout: 30_000 }, async () => {
    const { runTemporaryPatch } = await load();
    const r = repo();
    const o = options(r);
    await withFakeGit(sleepOn("-R"), async () => {
      const result = await runTemporaryPatch(o.options);
      expect(result).toMatchObject({ kind: "not back", files: ["src/a.ts"] });
    });
    expect(o.out.stderr).toContain("tp: `git apply -R` did not end within 0.5 seconds, so cstack stopped it.\n");
    expect(JSON.parse(readFileSync(join(o.marker, "marker.json"), "utf8"))).toHaveProperty("left");
    expect(readFileSync(join(r.root, "src/a.ts"), "utf8")).toBe("patched\n");
    expect(existsSync(join(r.out, "ran"))).toBe(true);
  });

  it("gives git apply --check the copy of the patch in the marker as a file", { timeout: 30_000 }, async () => {
    const { runTemporaryPatch } = await load();
    const r = repo();
    const o = options(r);
    const log = join(temp(), "calls.log");
    await withFakeGit(() => `echo "$*" >> '${log}'`, async () => {
      expect((await runTemporaryPatch(o.options)).kind).toBe("back");
    });
    const lines = readFileSync(log, "utf8").split("\n").filter((line) => line !== "");
    expect(lines).toContain(`apply --check --recount ${join(o.marker, "break.patch")}`);
    expect(lines.some((line) => line.endsWith(" -"))).toBe(false);
  });
});
