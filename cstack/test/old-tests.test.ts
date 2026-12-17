import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { collect, git, makeRepo } from "./helpers/repo.js";

async function load() {
  return await import("../src/publish/old-tests.js");
}

const put = (dir: string, file: string, text: string) => {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), text);
};

/** Commits the given files with a message, with a Cstack-Unit trailer when a unit is given. */
function commit(dir: string, files: Record<string, string | null>, unit?: number): string {
  for (const [file, text] of Object.entries(files)) {
    if (text === null) git(dir, "rm", "-q", file);
    else {
      put(dir, file, text);
      git(dir, "add", file);
    }
  }
  const message = unit === undefined ? "chore: change" : `feat(cli): unit ${unit}\n\nCstack-Unit: ${unit}`;
  git(dir, "commit", "-q", "--allow-empty", "-m", message);
  return git(dir, "rev-parse", "HEAD");
}

/** A repository whose main branch holds some old files, with the feature branch checked out. */
function repoWith(files: Record<string, string>): { dir: string; base: string } {
  const dir = makeRepo();
  const base = commit(dir, files);
  git(dir, "branch", "-M", "main");
  git(dir, "checkout", "-q", "-b", "feature");
  return { dir, base };
}

const names = (list: { file: string }[]) => list.map((e) => e.file).sort();

describe("listOldTests", () => {
  it("lists a changed and a deleted test file of the branch in their version from the merge base, and leaves out code files and new test files", async () => {
    const { listOldTests } = await load();
    const { dir, base } = repoWith({
      "test/a.test.ts": "a0\n",
      "test/b.test.ts": "b0\n",
      "src/code.ts": "c0\n",
    });
    commit(dir, { "test/a.test.ts": "a1\n", "test/b.test.ts": null, "src/code.ts": "c1\n", "test/new.test.ts": "n\n" });
    const found = listOldTests(dir, "main");
    expect(names(found.target)).toEqual(["test/a.test.ts", "test/b.test.ts"]);
    const a = found.target.find((e) => e.file === "test/a.test.ts")!;
    const b = found.target.find((e) => e.file === "test/b.test.ts")!;
    expect(a).toMatchObject({ from: base, atHead: true });
    expect(b).toMatchObject({ from: base, atHead: false });
    expect(a.patch.toString()).toContain("a0");
    rmSync(dir, { recursive: true });
  });

  it("throws an error that holds the message about a target branch that does not exist", async () => {
    const { listOldTests } = await load();
    const { dir } = repoWith({ "test/a.test.ts": "a0\n" });
    expect(() => listOldTests(dir, "nope")).toThrow('The target branch "nope" does not exist.');
    rmSync(dir, { recursive: true });
  });

  it("counts a renamed test file as deleted at its old path", async () => {
    const { listOldTests } = await load();
    const { dir } = repoWith({ "test/c.test.ts": "c0\n", "test/keep.test.ts": "k0\n" });
    git(dir, "mv", "test/c.test.ts", "test/d.test.ts");
    commit(dir, { "test/keep.test.ts": "k1\n" });
    const found = listOldTests(dir, "main");
    expect(names(found.target)).toEqual(["test/c.test.ts", "test/keep.test.ts"]);
    expect(found.target.find((e) => e.file === "test/c.test.ts")!.atHead).toBe(false);
    rmSync(dir, { recursive: true });
  });

  it("does not list a unit test that a later commit changed, because its version is not on the target branch", async () => {
    const { listOldTests } = await load();
    const { dir } = repoWith({ "README.md": "x\n" });
    commit(dir, { "test/u.test.ts": "v1\n" }, 1);
    commit(dir, { "test/u.test.ts": "v2\n" });
    expect(Object.values(listOldTests(dir, "main")).flat()).toEqual([]);
    rmSync(dir, { recursive: true });
  });

  it("gives patches that put back a changed test file and recreate a deleted one, and come off again", async () => {
    const { listOldTests } = await load();
    const { dir } = repoWith({ "test/a.test.ts": "a0\n", "test/b.test.ts": "b0\n" });
    commit(dir, { "test/a.test.ts": "a1\n", "test/b.test.ts": null });
    const found = listOldTests(dir, "main");
    expect(found.target).toHaveLength(2);
    const holder = mkdtempSync(join(tmpdir(), "cstack-old-"));
    const patchFile = join(holder, "all.patch");
    writeFileSync(patchFile, Buffer.concat(found.target.map((e) => e.patch)));
    git(dir, "apply", "--recount", patchFile);
    expect(readFileSync(join(dir, "test/a.test.ts"), "utf8")).toBe("a0\n");
    expect(readFileSync(join(dir, "test/b.test.ts"), "utf8")).toBe("b0\n");
    git(dir, "apply", "-R", "--recount", patchFile);
    expect(readFileSync(join(dir, "test/a.test.ts"), "utf8")).toBe("a1\n");
    expect(existsSync(join(dir, "test/b.test.ts"))).toBe(false);
    rmSync(dir, { recursive: true });
    rmSync(holder, { recursive: true });
  });

  it("marks a changed snapshot with the test file that owns it, also at the root of the repository", async () => {
    const { listOldTests } = await load();
    const { dir } = repoWith({
      "a.test.ts": "a\n",
      "__snapshots__/a.test.ts.snap": "s0\n",
      "test/b.test.ts": "b\n",
      "test/__snapshots__/b.test.ts.snap": "t0\n",
      "test/c.test.ts": "c0\n",
    });
    commit(dir, { "__snapshots__/a.test.ts.snap": "s1\n", "test/__snapshots__/b.test.ts.snap": "t1\n", "test/c.test.ts": "c1\n" });
    const found = listOldTests(dir, "main");
    const by = (f: string) => found.target.find((e) => e.file === f)!;
    expect(by("__snapshots__/a.test.ts.snap").owner).toBe("a.test.ts");
    expect(by("test/__snapshots__/b.test.ts.snap")).toMatchObject({ owner: "test/b.test.ts", version: "the version on the target branch", atHead: true });
    expect(by("test/__snapshots__/b.test.ts.snap").patch.toString()).toContain("t0");
    expect(by("test/c.test.ts").owner).toBeUndefined();
    rmSync(dir, { recursive: true });
  });

  it("leaves the owner out when HEAD lacks the test file or when the file that the snapshot names is not a test file", async () => {
    const { listOldTests } = await load();
    const { dir } = repoWith({
      "test/gone.test.ts": "g\n",
      "test/__snapshots__/gone.test.ts.snap": "g0\n",
      "src/util.ts": "u\n",
      "src/__snapshots__/util.ts.snap": "u0\n",
      "test/e.test.ts": "e\n",
      "test/__snapshots__/e.test.ts.snap": "e0\n",
    });
    commit(dir, {
      "test/gone.test.ts": null,
      "test/__snapshots__/gone.test.ts.snap": "g1\n",
      "src/__snapshots__/util.ts.snap": "u1\n",
      "test/__snapshots__/e.test.ts.snap": "e1\n",
    });
    const found = listOldTests(dir, "main");
    const by = (f: string) => found.target.find((e) => e.file === f)!;
    expect(by("test/__snapshots__/e.test.ts.snap").owner).toBe("test/e.test.ts");
    expect(by("test/__snapshots__/gone.test.ts.snap").owner).toBeUndefined();
    expect(by("src/__snapshots__/util.ts.snap").owner).toBeUndefined();
    rmSync(dir, { recursive: true });
  });

});

describe("oldTestRuns", () => {
  const entry = (file: string, owner?: string, version = "the version on the target branch") => ({
    file,
    version,
    from: "abc",
    atHead: true,
    patch: Buffer.alloc(0),
    ...(owner === undefined ? {} : { owner }),
  });

  it("runs the owner in place of its snapshot, once when the owner has an entry of its own, and a snapshot without an owner on its own", async () => {
    const { oldTestRuns } = await load();
    const runs = oldTestRuns([
      entry("test/__snapshots__/a.test.ts.snap", "test/a.test.ts"),
      entry("test/__snapshots__/b.test.ts.snap", "test/b.test.ts"),
      entry("test/b.test.ts"),
      entry("test/__snapshots__/x.snap"),
    ]);
    expect(runs.map((r) => [r.file, r.snapshot])).toEqual([
      ["test/a.test.ts", "test/__snapshots__/a.test.ts.snap"],
      ["test/b.test.ts", undefined],
      ["test/__snapshots__/x.snap", undefined],
    ]);
    expect(runs[0].version).toBe("the version on the target branch");
  });

  it("sets ci only for a run whose group puts back the old snapshot of the file that runs", async () => {
    const { oldTestRuns } = await load();
    const runs = oldTestRuns([
      entry("test/__snapshots__/a.test.ts.snap", "test/a.test.ts"),
      entry("test/b.test.ts"),
      entry("test/__snapshots__/b.test.ts.snap", "test/b.test.ts"),
      entry("test/gone.test.ts"),
      entry("test/__snapshots__/gone.test.ts.snap"),
      entry("test/plain.test.ts"),
    ]);
    const ci = Object.fromEntries(runs.map((r) => [r.file, r.ci]));
    expect(ci).toMatchObject({ "test/a.test.ts": true, "test/b.test.ts": true, "test/gone.test.ts": true, "test/plain.test.ts": false, "test/__snapshots__/gone.test.ts.snap": false });
  });
});

describe("checkOldTests stops with code 5 when git cannot read HEAD, and with code 3 without a per-case report", () => {
  const options = (dir: string, io: ReturnType<typeof collect>["io"], commands: import("../src/settings.js").TestCommands | undefined) => ({
    root: dir,
    run: "7",
    runDir: mkdtempSync(join(tmpdir(), "cstack-run-")),
    targetBranch: "main",
    commands,
    io,
    home: undefined,
    lock: { path: join(mkdtempSync(join(tmpdir(), "cstack-lock-")), "commit.lock"), waitMs: 0 },
    now: () => 0,
  });

  it("throws a failure with code 5 that names HEAD when git cannot read HEAD at the start", async () => {
    const { checkOldTests } = await load();
    const { dir } = repoWith({ "test/a.test.ts": "a0\n" });
    commit(dir, { "test/a.test.ts": "a1\n" });
    writeFileSync(join(dir, ".git", "HEAD"), "ref: refs/heads/missing\n");
    const { io } = collect();
    const error = await checkOldTests(options(dir, io, undefined)).then(() => undefined, (e) => e);
    expect(error).toMatchObject({ exitCode: 5 });
    expect(error?.message).toContain("git could not read HEAD at the start of the check of the old tests, so nothing was pushed.");
    expect(error?.message).not.toContain("git merge-base failed");
  });

  it("throws a failure with code 5 when git cannot read HEAD at the end, and does not say that HEAD moved", async () => {
    const { checkOldTests } = await load();
    const { dir } = repoWith({ "test/a.test.ts": "a0\n" });
    commit(dir, { "test/a.test.ts": "a1\n" });
    const { io, out } = collect();
    const commands = {
      all: "true",
      file: "printf '<testsuites><testsuite><testcase name=\"t\"></testcase></testsuite></testsuites>' > {report}; echo 'ref: refs/heads/missing' > .git/HEAD",
      report: "junit" as const,
    };
    const error = await checkOldTests(options(dir, io, commands)).then(() => undefined, (e) => e);
    expect(error).toMatchObject({ exitCode: 5 });
    expect(error?.message).toContain("git could not read HEAD at the end of the check of the old tests, so cstack cannot say whether HEAD moved.");
    expect(out.stderr).not.toContain("HEAD moved");
    expect(readFileSync(join(dir, "test/a.test.ts"), "utf8")).toBe("a1\n");
  });

  it("stops with code 3 when the settings declare no per-case report, and asks the user for the change instead of ordering it", async () => {
    const { checkOldTests } = await load();
    const { dir } = repoWith({ "test/a.test.ts": "a0\n" });
    commit(dir, { "test/a.test.ts": "a1\n" });
    const { io, out } = collect();
    const result = await checkOldTests(options(dir, io, { all: "true", file: "true" }));
    expect(result.exitCode).toBe(3);
    expect(out.stderr).toContain("cstack publish: an old test needs checking, but the settings declare no per-case report, so cstack cannot see which case fails.");
    expect(out.stderr).toContain('Ask the user for this change to .cstack/settings.json: add {report} to testCommands.file and "report": "junit" to testCommands.');
    expect(out.stderr).toContain("Open that stop with `cstack report submit question --topic security --run 7`.");
    expect(out.stderr).not.toMatch(/(?:^|\. )Add \{report\}/);
  });
});

describe("oldTestLines", () => {
  const folder = (record: unknown) => {
    const dir = mkdtempSync(join(tmpdir(), "old-lines-"));
    if (record !== undefined) writeFileSync(join(dir, "publish.json"), JSON.stringify(record));
    return dir;
  };
  const hash = "0123456789abcdef";

  it("says that publish.json holds no result when the publish is over and the file or the result is missing", async () => {
    const { oldTestLines } = await load();
    const empty = folder(undefined);
    const noResult = folder({});
    const line = ["publish: old tests: publish.json holds no result of the check"];
    expect(oldTestLines(empty, true)).toEqual(line);
    expect(oldTestLines(noResult, true)).toEqual(line);
    rmSync(empty, { recursive: true });
    rmSync(noResult, { recursive: true });
  });

  it("prints nothing when the publish is not over and there is no result", async () => {
    const { oldTestLines } = await load();
    const dir = folder(undefined);
    expect(oldTestLines(dir, false)).toEqual([]);
    rmSync(dir, { recursive: true });
  });

  it("says that there was nothing to check, with the short hash", async () => {
    const { oldTestLines } = await load();
    const dir = folder({ oldTests: { commit: hash, result: "nothing to check", runs: [] } });
    expect(oldTestLines(dir, true)).toEqual(["publish: old tests: nothing to check on commit 0123456"]);
    rmSync(dir, { recursive: true });
  });

  it("prints a summary and one line for each run, with its snapshot, and the count of unstable cases", async () => {
    const { oldTestLines } = await load();
    const dir = folder({
      oldTests: {
        commit: hash,
        result: "failed",
        runs: [
          { file: "test/a.test.ts", version: "the version on the target branch", cases: 3, rerun: true, failedTwice: ["x"], unstable: ["y", "z"] },
          { file: "test/b.test.ts", version: "unit 1", snapshot: "test/__snapshots__/b.test.ts.snap", cases: 1, rerun: false, failedTwice: [], unstable: [] },
        ],
      },
    });
    expect(oldTestLines(dir, true)).toEqual([
      "publish: old tests: failed on commit 0123456, 2 file run(s), 2 unstable case(s)",
      "publish: old test \"test/a.test.ts\" in the version on the target branch: 3 case(s), run twice",
      "publish: old test \"test/b.test.ts\" with its snapshot \"test/__snapshots__/b.test.ts.snap\" in unit 1: 1 case(s)",
    ]);
    rmSync(dir, { recursive: true });
  });

  it("gives the reason when the check stopped", async () => {
    const { oldTestLines } = await load();
    const dir = folder({ oldTests: { commit: hash, result: "stopped", reason: "HEAD moved", runs: [] } });
    expect(oldTestLines(dir, true)).toEqual(["publish: old tests: stopped on commit 0123456, 0 file run(s), 0 unstable case(s), because HEAD moved"]);
    rmSync(dir, { recursive: true });
  });
});

