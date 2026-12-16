import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RunLocationError, locateRun, repositoryRoot } from "../src/run-locate.js";
import { RunStateError, createRun, runFolder, writeCurrentRun, writeState } from "../src/run-state.js";

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], {
    cwd,
    encoding: "utf8",
  }).trim();


function setup() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "cstack-locate-")));
  const repo = join(base, "repo");
  mkdirSync(join(repo, "sub"), { recursive: true });
  git(repo, "init", "-b", "main");
  writeFileSync(join(repo, "file.txt"), "x\n");
  git(repo, "add", ".");
  git(repo, "commit", "-m", "chore: start");
  return { base, repo, sub: join(repo, "sub") };
}

function failure(fn: () => unknown): Error & { exitCode?: number } {
  try {
    fn();
  } catch (error) {
    return error as Error;
  }
  throw new Error("expected an error");
}

describe("locateRun", () => {
  it("exits with 2 when there is no --run and no current run", () => {
    const { repo } = setup();
    const error = failure(() => locateRun(repo, undefined));
    expect(error).toBeInstanceOf(RunLocationError);
    expect((error as RunLocationError).exitCode).toBe(2);
    expect(error.message).toBe("There is no current run in this worktree. Give the run with --run <name>.");
  });

  it("exits with 2 outside a git repository", () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "cstack-nogit-")));
    expect((failure(() => repositoryRoot(dir)) as RunLocationError).exitCode).toBe(2);
  });

  it("returns the real root, the run name, the run folder and the state", () => {
    const { base, repo, sub } = setup();
    const state = createRun(repo, "12", "#12");
    symlinkSync(repo, join(base, "alias"));
    const found = locateRun(join(base, "alias", "sub"), "#12");
    expect(found).toEqual({ root: repo, run: "12", folder: runFolder(repo, "12"), state });
    expect(locateRun(sub, "12").run).toBe("12");
  });

  it("reads the current run of the worktree, and lets --run win over it", () => {
    const { repo, sub } = setup();
    createRun(repo, "12", "#12");
    createRun(repo, "13", "#13");
    writeCurrentRun(repo, "12");
    expect(locateRun(sub, undefined).run).toBe("12");
    expect(locateRun(sub, "13").run).toBe("13");
  });

  it("exits with 3 when --run names a run that has no state file", () => {
    const { repo } = setup();
    const error = failure(() => locateRun(repo, "#9"));
    expect((error as RunLocationError).exitCode).toBe(3);
    expect(error.message).toBe(`The run "9" does not exist. Start it with cstack next --run '<key>'.`);
  });

  it("exits with 3 when the current run has no state file", () => {
    const { repo } = setup();
    writeCurrentRun(repo, "9");
    const error = failure(() => locateRun(repo, undefined));
    expect((error as RunLocationError).exitCode).toBe(3);
    expect(error.message).toBe(`The current run "9" has no state file. Give the run with --run <name>.`);
  });

  it("refuses a run name that holds a path, with exit code 3", () => {
    const { repo } = setup();
    const error = failure(() => locateRun(repo, "../hooks"));
    expect(error).toBeInstanceOf(RunStateError);
    expect((error as RunStateError).exitCode).toBe(3);
  });

  it("keeps the RunStateError of a state file that cannot be read", () => {
    const { repo } = setup();
    const state = createRun(repo, "12", "#12");
    writeState(repo, "12", { ...state, format: "cstack-run/9" as never });
    expect(failure(() => locateRun(repo, "12"))).toBeInstanceOf(RunStateError);
  });
});
