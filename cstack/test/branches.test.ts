import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TargetBranchError, isBranchName, targetRef } from "../src/branches.js";
import { failWith } from "../src/commands/errors.js";
import { collect, git, makeRepo } from "./helpers/plan-repo.js";

const thrown = (fn: () => unknown): TargetBranchError => {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(TargetBranchError);
    return error as TargetBranchError;
  }
  throw new Error("did not throw");
};

describe("isBranchName", () => {
  it.each(["main", "gambitl/plan-format", "release/1.2+x", "a_b"])("accepts %s", (name) => {
    expect(isBranchName(name)).toBe(true);
  });

  it.each(["", "-x", "/x", ".x", "x/", "x.", "x.lock", "a..b", "a//b", "a b", "café", "--upload-pack=x"])("refuses %j", (name) => {
    expect(isBranchName(name)).toBe(false);
  });
});

describe("targetRef", () => {
  it("refuses a bad target branch name with exit code 3 and its message", () => {
    const error = thrown(() => targetRef("/nonexistent-folder", "--output=x"));
    expect(error.exitCode).toBe(3);
    expect(error.message).toBe('"--output=x" is not a valid branch name.');
  });

  it("refuses a target branch that does not exist with exit code 3 and its message", () => {
    const error = thrown(() => targetRef(makeRepo(), "nope"));
    expect(error.exitCode).toBe(3);
    expect(error.message).toBe('The target branch "nope" does not exist.');
  });

  it("returns the local branch when it has no upstream", () => {
    expect(targetRef(makeRepo(), "main")).toBe("main");
  });

  it("returns the upstream when the branch has one", () => {
    const dir = makeRepo();
    const remote = mkdtempSync(join(tmpdir(), "cstack-remote-"));
    git(remote, "init", "-q", "--bare");
    git(dir, "remote", "add", "origin", remote);
    git(dir, "push", "-q", "-u", "origin", "main");
    expect(targetRef(dir, "main")).toBe("origin/main");
  });
});

describe("failWith", () => {
  it("prints the prefix and the message of a TargetBranchError and returns 3", () => {
    const { out, io } = collect();
    expect(failWith(new TargetBranchError("The target branch \"x\" does not exist."), io, "cstack publish: ")).toBe(3);
    expect(out.stderr).toBe('cstack publish: The target branch "x" does not exist.\n');
  });
});
