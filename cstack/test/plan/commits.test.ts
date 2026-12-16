import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PlanFormatError } from "../../src/plan/read.js";
import { targetRef } from "../../src/plan/commits.js";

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

describe("targetRef", () => {
  it("refuses a bad target branch name with exit code 3", () => {
    expect(code(() => targetRef("/nonexistent-folder", "--output=x"))).toBe(3);
  });

  it("refuses a target branch that does not exist with exit code 3", () => {
    expect(code(() => targetRef(repo(), "nope"))).toBe(3);
  });

  it("returns the local branch when it has no upstream", () => {
    expect(targetRef(repo(), "main")).toBe("main");
  });
});
