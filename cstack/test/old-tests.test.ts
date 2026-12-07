import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { git, makeRepo } from "./helpers/plan-repo.js";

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
    expect(a).toMatchObject({ from: base, units: [], atHead: true });
    expect(b).toMatchObject({ from: base, units: [], atHead: false });
    expect(a.patch.toString()).toContain("a0");
    expect(found.units).toEqual([]);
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

  it("lists a test file that a later commit changed in its version from the newest unit commit that touched it", async () => {
    const { listOldTests } = await load();
    const { dir } = repoWith({ "README.md": "x\n" });
    commit(dir, { "test/u.test.ts": "v1\n" }, 1);
    const first = commit(dir, { "test/u.test.ts": "v2\n" }, 2);
    commit(dir, { "test/u.test.ts": "v3\n" });
    const found = listOldTests(dir, "main");
    expect(found.units).toHaveLength(1);
    expect(found.units[0]).toMatchObject({ file: "test/u.test.ts", from: first, units: [2], atHead: true });
    expect(found.units[0].patch.toString()).toContain("v2");
    rmSync(dir, { recursive: true });
  });

  it("leaves out a unit test whose version equals HEAD and a test file that its newest unit commit deleted", async () => {
    const { listOldTests } = await load();
    const { dir } = repoWith({ "README.md": "x\n" });
    commit(dir, { "test/same.test.ts": "s1\n", "test/gone.test.ts": "g1\n", "test/live.test.ts": "l1\n" }, 1);
    commit(dir, { "test/gone.test.ts": null }, 2);
    commit(dir, { "test/live.test.ts": "l2\n" });
    commit(dir, { "test/same.test.ts": "s2\n" }, 3);
    const found = listOldTests(dir, "main");
    expect(names(found.units)).toEqual(["test/live.test.ts"]);
    rmSync(dir, { recursive: true });
  });

  it("lists a unit test that a later commit deleted, as a file that HEAD lacks", async () => {
    const { listOldTests } = await load();
    const { dir } = repoWith({ "README.md": "x\n" });
    commit(dir, { "test/h.test.ts": "h1\n" }, 1);
    commit(dir, { "test/h.test.ts": null });
    const found = listOldTests(dir, "main");
    expect(found.units).toHaveLength(1);
    expect(found.units[0]).toMatchObject({ file: "test/h.test.ts", units: [1], atHead: false });
    expect(found.units[0].patch.toString()).toContain("h1");
    rmSync(dir, { recursive: true });
  });

  it("leaves out a unit test that differs from HEAD only because a merge of the target branch changed it", async () => {
    const { listOldTests } = await load();
    const { dir } = repoWith({ "test/m.test.ts": "1\n2\n3\n4\n5\n6\n7\n8\n9\n" });
    commit(dir, { "test/m.test.ts": "one\n2\n3\n4\n5\n6\n7\n8\n9\n" }, 1);
    commit(dir, { "test/q.test.ts": "q1\n" }, 2);
    commit(dir, { "test/q.test.ts": "q2\n" });
    git(dir, "checkout", "-q", "main");
    commit(dir, { "test/m.test.ts": "1\n2\n3\n4\n5\n6\n7\n8\nnine\n" });
    git(dir, "checkout", "-q", "feature");
    git(dir, "merge", "-q", "--no-edit", "main");
    expect(readFileSync(join(dir, "test/m.test.ts"), "utf8")).toBe("one\n2\n3\n4\n5\n6\n7\n8\nnine\n");
    const found = listOldTests(dir, "main");
    expect(names(found.units)).toEqual(["test/q.test.ts"]);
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
});
