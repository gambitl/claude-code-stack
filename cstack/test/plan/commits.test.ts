import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PlanFormatError } from "../../src/plan/read.js";
import { commitOnBranch, listCommitFiles, listUnitCommits } from "../../src/plan/commits.js";

const git = (cwd: string, ...args: string[]) =>
  execFileSync(
    "git",
    ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args],
    { cwd, encoding: "utf8" },
  ).trim();

const tmp = () => mkdtempSync(join(tmpdir(), "cstack-commits-"));

const commit = (dir: string, message: string) => {
  writeFileSync(join(dir, "f.txt"), `${Math.random()}`);
  git(dir, "add", "f.txt");
  git(dir, "commit", "-m", message);
  return git(dir, "rev-parse", "HEAD");
};

const repo = () => {
  const dir = tmp();
  git(dir, "init", "-b", "main");
  commit(dir, "chore: start");
  return dir;
};

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(PlanFormatError);
    return (error as PlanFormatError).exitCode;
  }
  throw new Error("did not throw");
};

describe("listUnitCommits", () => {
  it("ignores a trailer that is already on the target branch", () => {
    const dir = repo();
    commit(dir, "feat: old\n\nCstack-Unit: 2");
    git(dir, "switch", "-c", "work");
    const hash = commit(dir, "feat: new\n\nCstack-Unit: 3");
    commit(dir, "feat: plain");
    const result = listUnitCommits(dir, "main");
    expect(result.units).toEqual({ 3: [hash] });
    expect(result.invalid).toEqual([]);
  });

  it("compares with origin/main when the local main is stale", () => {
    const remote = tmp();
    git(remote, "init", "--bare", "-b", "main");
    const dir = repo();
    git(dir, "remote", "add", "origin", remote);
    git(dir, "push", "-u", "origin", "main");
    git(dir, "switch", "-c", "work");
    commit(dir, "feat: a\n\nCstack-Unit: 2");
    git(dir, "push", "origin", "work:main");
    git(dir, "fetch", "origin");
    const hash = commit(dir, "feat: b\n\nCstack-Unit: 4");
    expect(listUnitCommits(dir, "main").units).toEqual({ 4: [hash] });
  });

  it("compares with the local branch when there is no remote", () => {
    const dir = repo();
    git(dir, "switch", "-c", "work");
    const hash = commit(dir, "feat: a\n\nCstack-Unit: 1");
    expect(listUnitCommits(dir, "main").units).toEqual({ 1: [hash] });
  });

  it("does not find a trailer separated from the final paragraph", () => {
    const dir = repo();
    git(dir, "switch", "-c", "work");
    commit(dir, "feat: a\n\nCstack-Unit: 2\n\nCo-Authored-By: A <a@example.com>");
    expect(listUnitCommits(dir, "main")).toEqual({ units: {}, invalid: [] });
  });

  it("counts a commit with two trailers for both units", () => {
    const dir = repo();
    git(dir, "switch", "-c", "work");
    const hash = commit(dir, "feat: a\n\nCstack-Unit: 1\nCstack-Unit: 2\nCo-Authored-By: A <a@example.com>");
    expect(listUnitCommits(dir, "main").units).toEqual({ 1: [hash], 2: [hash] });
  });

  it("returns an invalid trailer value in its own list", () => {
    const dir = repo();
    git(dir, "switch", "-c", "work");
    commit(dir, "feat: a\n\nCstack-Unit: abc");
    expect(listUnitCommits(dir, "main")).toEqual({ units: {}, invalid: ["abc"] });
  });

  it("refuses a bad target branch name with exit code 3", () => {
    mkdirSync(join(tmp(), "none"));
    expect(code(() => listUnitCommits("/nonexistent-folder", "--output=x"))).toBe(3);
  });

  it("refuses a target branch that does not exist with exit code 3", () => {
    expect(code(() => listUnitCommits(repo(), "nope"))).toBe(3);
  });
});

describe("listCommitFiles", () => {
  it("lists renamed and non-ASCII files, sorted and unquoted", () => {
    const dir = repo();
    writeFileSync(join(dir, "a.txt"), "same content\n");
    git(dir, "add", "a.txt");
    git(dir, "commit", "-m", "chore: add a");
    git(dir, "mv", "a.txt", "b.txt");
    writeFileSync(join(dir, "café.md"), "x");
    git(dir, "add", "café.md");
    git(dir, "commit", "-m", "feat: rename and add");
    const hash = git(dir, "rev-parse", "HEAD");
    expect(listCommitFiles(dir, [hash])).toEqual({ [hash]: ["a.txt", "b.txt", "café.md"] });
  });

  it("throws PlanFormatError when git fails", () => {
    expect(code(() => listCommitFiles(repo(), ["0".repeat(40)]))).toBeDefined();
  });
});

const commitFile = (dir: string, file: string, content: string, message: string) => {
  writeFileSync(join(dir, file), content);
  git(dir, "add", file);
  git(dir, "commit", "-m", message);
  return git(dir, "rev-parse", "HEAD");
};

describe("commitOnBranch", () => {
  it("says that a commit of HEAD is kept, in lower and in upper case", () => {
    const dir = repo();
    git(dir, "switch", "-c", "work");
    const hash = commit(dir, "feat: a");
    expect(commitOnBranch(dir, "main", hash.slice(0, 7))).toEqual({ ref: "main", state: "kept" });
    expect(commitOnBranch(dir, "main", hash.slice(0, 7).toUpperCase()).state).toBe("kept");
    expect(commitOnBranch(dir, "main", hash).state).toBe("kept");
  });

  it("says that a commit that only the target branch holds is kept", () => {
    const dir = repo();
    git(dir, "switch", "-c", "work");
    git(dir, "switch", "main");
    const hash = commitFile(dir, "m.txt", "m", "feat: on main");
    git(dir, "switch", "work");
    expect(commitOnBranch(dir, "main", hash)).toEqual({ ref: "main", state: "kept" });
  });

  it("says that a commit that a rebase replaced is gone, and names the target ref", () => {
    const dir = repo();
    git(dir, "switch", "-c", "work");
    const old = commitFile(dir, "w.txt", "w", "feat: on work");
    git(dir, "switch", "main");
    commitFile(dir, "m.txt", "m", "feat: on main");
    git(dir, "switch", "work");
    git(dir, "rebase", "main");
    expect(git(dir, "rev-parse", "HEAD")).not.toBe(old);
    expect(commitOnBranch(dir, "main", old)).toEqual({ ref: "main", state: "gone" });
    expect(commitOnBranch(dir, "main", git(dir, "rev-parse", "HEAD")).state).toBe("kept");
  });

  it("says that a commit that a rebase dropped is gone", () => {
    const dir = repo();
    git(dir, "switch", "-c", "work");
    const old = commitFile(dir, "same.txt", "same", "feat: on work");
    const keep = commitFile(dir, "w.txt", "w", "feat: other");
    git(dir, "switch", "main");
    commitFile(dir, "same.txt", "same", "feat: same change on main");
    git(dir, "switch", "work");
    git(dir, "rebase", "main");
    expect(commitOnBranch(dir, "main", old).state).toBe("gone");
    expect(commitOnBranch(dir, "main", keep).state).toBe("gone");
    expect(commitOnBranch(dir, "main", git(dir, "rev-parse", "HEAD")).state).toBe("kept");
  });

  it("says that a commit that only another branch holds is gone", () => {
    const dir = repo();
    git(dir, "switch", "-c", "other");
    const hash = commitFile(dir, "o.txt", "o", "feat: on other");
    git(dir, "switch", "-c", "work", "main");
    expect(commitOnBranch(dir, "main", hash)).toEqual({ ref: "main", state: "gone" });
    git(dir, "switch", "other");
    expect(commitOnBranch(dir, "main", hash).state).toBe("kept");
  });

  it("reads the upstream of the target branch when it has one", () => {
    const remote = tmp();
    git(remote, "init", "--bare", "-b", "main");
    const dir = repo();
    git(dir, "remote", "add", "origin", remote);
    git(dir, "push", "-u", "origin", "main");
    git(dir, "switch", "-c", "work");
    const hash = commit(dir, "feat: a");
    git(dir, "push", "origin", "work:main");
    git(dir, "fetch", "origin");
    git(dir, "reset", "--hard", "main");
    expect(commitOnBranch(dir, "main", hash)).toEqual({ ref: "origin/main", state: "kept" });
    const lost = commitFile(dir, "x.txt", "x", "feat: lost");
    git(dir, "reset", "--hard", "main");
    expect(commitOnBranch(dir, "main", lost)).toEqual({ ref: "origin/main", state: "gone" });
  });

  it("says that a word is not a commit when git cannot resolve it, when it names a tree, or when it is a branch name, and still finds a real commit", () => {
    const dir = repo();
    git(dir, "switch", "-c", "work");
    const hash = commit(dir, "feat: a");
    const tree = git(dir, "rev-parse", "HEAD^{tree}");
    expect(commitOnBranch(dir, "main", "deadbee").state).toBe("not-a-commit");
    expect(commitOnBranch(dir, "main", tree.slice(0, 10)).state).toBe("not-a-commit");
    git(dir, "branch", "abcdef1");
    expect(commitOnBranch(dir, "main", "abcdef1").state).toBe("not-a-commit");
    expect(commitOnBranch(dir, "main", hash.slice(0, 8))).toEqual({ ref: "main", state: "kept" });
  });

  it("says that it cannot read a target branch that does not exist, and still keeps a commit of HEAD", () => {
    const dir = repo();
    git(dir, "switch", "-c", "work");
    const kept = commit(dir, "feat: a");
    git(dir, "switch", "main");
    git(dir, "switch", "-c", "other");
    const lone = commitFile(dir, "o.txt", "o", "feat: other");
    git(dir, "switch", "work");
    expect(commitOnBranch(dir, "nope", lone)).toEqual({ ref: "nope", state: "unreadable" });
    expect(commitOnBranch(dir, "nope", kept)).toEqual({ ref: "nope", state: "kept" });
  });
});
