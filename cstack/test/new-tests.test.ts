import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { git, makeRepo } from "./helpers/plan-repo.js";
import type { TestCase } from "../src/junit-report.js";

async function load() {
  return await import("../src/publish/new-tests.js");
}

function commit(dir: string, files: Record<string, string | null>): string {
  for (const [file, text] of Object.entries(files)) {
    if (text === null) git(dir, "rm", "-q", file);
    else {
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), text);
      git(dir, "add", file);
    }
  }
  git(dir, "commit", "-q", "--allow-empty", "-m", "chore: change");
  return git(dir, "rev-parse", "HEAD");
}

function repoWith(files: Record<string, string>): { dir: string; base: string } {
  const dir = makeRepo();
  const base = commit(dir, files);
  git(dir, "branch", "-M", "main");
  git(dir, "checkout", "-q", "-b", "feature");
  return { dir, base };
}

const c = (name: string, outcome: TestCase["outcome"], failureType?: string): TestCase => ({
  name,
  outcome,
  ...(failureType === undefined ? {} : { failureType }),
});

describe("listNewTests", () => {
  it("lists the test files that the branch added or changed and that HEAD holds, and leaves out deleted test files and code files", async () => {
    const { listNewTests } = await load();
    const { dir, base } = repoWith({ "test/a.test.ts": "a0\n", "test/b.test.ts": "b0\n", "src/code.ts": "c0\n" });
    commit(dir, { "test/a.test.ts": "a1\n", "test/b.test.ts": null, "src/code.ts": "c1\n", "test/new.test.ts": "n\n" });
    const found = listNewTests(dir, "main");
    expect(found.base).toBe(base);
    expect(found.files.map((f) => f.file).sort()).toEqual(["test/a.test.ts", "test/new.test.ts"]);
    expect(found.files.find((f) => f.file === "test/a.test.ts")).toMatchObject({ changed: true, oldText: "a0\n" });
    expect(found.files.find((f) => f.file === "test/new.test.ts")).toMatchObject({ changed: false });
    rmSync(dir, { recursive: true });
  });

  it("gives a patch that puts back the merge-base version of every code file of the branch and comes off again", async () => {
    const { listNewTests } = await load();
    const { dir } = repoWith({ "test/a.test.ts": "a0\n", "src/code.ts": "c0\n", "src/gone.ts": "g0\n" });
    commit(dir, { "test/a.test.ts": "a1\n", "src/code.ts": "c1\n", "src/gone.ts": null, "src/added.ts": "x\n" });
    const found = listNewTests(dir, "main");
    expect(found.patchFiles.sort()).toEqual(["src/added.ts", "src/code.ts"]);
    expect(found.watched.sort()).toEqual(["src/added.ts", "src/code.ts", "src/gone.ts"]);
    const holder = mkdtempSync(join(tmpdir(), "cstack-new-"));
    const patchFile = join(holder, "all.patch");
    writeFileSync(patchFile, found.patch);
    git(dir, "apply", "--recount", patchFile);
    expect(readFileSync(join(dir, "src/code.ts"), "utf8")).toBe("c0\n");
    expect(readFileSync(join(dir, "src/gone.ts"), "utf8")).toBe("g0\n");
    expect(existsSync(join(dir, "src/added.ts"))).toBe(false);
    expect(readFileSync(join(dir, "test/a.test.ts"), "utf8")).toBe("a1\n");
    git(dir, "apply", "-R", "--recount", patchFile);
    expect(readFileSync(join(dir, "src/code.ts"), "utf8")).toBe("c1\n");
    expect(existsSync(join(dir, "src/gone.ts"))).toBe(false);
    rmSync(dir, { recursive: true });
  });
});

describe("judgeNewTests", () => {
  it("splits the cases into assertion failures, failures with an error and passing cases", async () => {
    const { judgeNewTests } = await load();
    const [run] = judgeNewTests([
      {
        file: "test/n.test.ts",
        changed: false,
        cases: [
          c("s > a", "failed", "AssertionError"),
          c("s > b", "failed", "TypeError"),
          c("s > c", "error"),
          c("s > d", "passed"),
          c("s > e", "skipped"),
        ],
      },
    ]);
    expect(run).toMatchObject({ file: "test/n.test.ts", changed: false, assertion: ["s > a"], error: ["s > b", "s > c"], passing: ["s > d"], otherPassing: 0 });
  });

  it("lists every passing case of a new file, and in a changed file only the passing cases whose title is not in its old version, with a count of the others", async () => {
    const { judgeNewTests } = await load();
    const cases = [c("s > old one", "passed"), c("s > fresh one", "passed"), c("s > old two", "passed")];
    const [added, changed] = judgeNewTests([
      { file: "test/a.test.ts", changed: false, cases },
      { file: "test/b.test.ts", changed: true, oldText: 'it("old one")\nit("old two")\n', cases },
    ]);
    expect(added).toMatchObject({ passing: ["s > old one", "s > fresh one", "s > old two"], otherPassing: 0 });
    expect(changed).toMatchObject({ passing: ["s > fresh one"], otherPassing: 2 });
  });
});

describe("newTestLines", () => {
  it("prints the summary line and one line for each case", async () => {
    const { newTestLines } = await load();
    const commitHash = "abcdef1234567890";
    const run = { file: "test/n.test.ts", changed: true, assertion: ["s > a"], error: ["s > b"], passing: ["s > c"], otherPassing: 2 };
    const base = { time: "t", commit: commitHash, runs: [run] };
    expect(newTestLines({ ...base, result: "proved" })).toEqual([
      "publish: new tests: proved on commit abcdef1, 1 file run(s), 1 case(s) fail on an assertion, 1 case(s) fail with an error, 3 case(s) pass on the old code",
      'publish: new test "test/n.test.ts": "s > a" fails on an assertion',
      'publish: new test "test/n.test.ts": "s > b" fails with an error',
      'publish: new test "test/n.test.ts": "s > c" passes on the old code',
      'publish: new test "test/n.test.ts": 2 other case(s) pass on the old code',
    ]);
    expect(newTestLines({ ...base, result: "nothing fails", runs: [] })[0]).toBe(
      "publish: new tests: nothing fails on commit abcdef1, 0 file run(s), 0 case(s) fail on an assertion, 0 case(s) fail with an error, 0 case(s) pass on the old code",
    );
    expect(newTestLines({ ...base, result: "no test file", runs: [] })).toEqual(["publish: new tests: no test file on commit abcdef1"]);
    expect(newTestLines({ ...base, result: "no new behaviour", runs: [], reason: "a rename", late: true })).toEqual([
      "publish: new tests: no new behaviour on commit abcdef1: a rename",
      "publish: new tests: the line No new behaviour was added after the approval of the plan",
    ]);
    expect(newTestLines({ ...base, result: "no new behaviour", runs: [], reason: "a rename" })).toEqual([
      "publish: new tests: no new behaviour on commit abcdef1: a rename",
    ]);
    expect(newTestLines({ ...base, result: "not run", runs: [] })).toEqual([
      "publish: new tests: not run on commit abcdef1, because .cstack/settings.json has no testCommands",
    ]);
    expect(newTestLines({ ...base, result: "stopped", runs: [], reason: "HEAD moved" })).toEqual([
      "publish: new tests: stopped on commit abcdef1, because HEAD moved",
    ]);
  });
});
