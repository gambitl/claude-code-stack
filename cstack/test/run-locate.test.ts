import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RunLocationError, locateRun, planOfFlag, planOfRun, repositoryRoot } from "../src/run-locate.js";
import { RunStateError, createRun, runFolder, writeCurrentRun, writeFileAtomic, writeState } from "../src/run-state.js";
import { readPlan } from "../src/plan/read.js";

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], {
    cwd,
    encoding: "utf8",
  }).trim();

const PLAN = "docs/plans/x.md";
const plan = () => readPlan(readFileSync(new URL("./fixtures/plans/approved.md", import.meta.url), "utf8"));

function setup() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "cstack-locate-")));
  const repo = join(base, "repo");
  mkdirSync(join(repo, "docs", "plans"), { recursive: true });
  mkdirSync(join(repo, "sub"));
  git(repo, "init", "-b", "main");
  writeFileSync(join(repo, PLAN), "# plan\n");
  writeFileSync(join(base, "outside.md"), "# outside\n");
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
    const state = createRun(repo, "12", "#12", PLAN, plan());
    symlinkSync(repo, join(base, "alias"));
    const found = locateRun(join(base, "alias", "sub"), "#12");
    expect(found).toEqual({ root: repo, run: "12", folder: runFolder(repo, "12"), state });
    expect(locateRun(sub, "12").run).toBe("12");
  });

  it("reads the current run of the worktree, and lets --run win over it", () => {
    const { repo, sub } = setup();
    createRun(repo, "12", "#12", PLAN, plan());
    createRun(repo, "13", "#13", PLAN, plan());
    writeCurrentRun(repo, "12");
    expect(locateRun(sub, undefined).run).toBe("12");
    expect(locateRun(sub, "13").run).toBe("13");
  });

  it("exits with 3 when --run names a run that has no state file", () => {
    const { repo } = setup();
    const error = failure(() => locateRun(repo, "#9"));
    expect((error as RunLocationError).exitCode).toBe(3);
    expect(error.message).toBe(`The run "9" does not exist. Start it with cstack next --done ticket --run '<key>' --plan <plan file>.`);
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
    const state = createRun(repo, "12", "#12", PLAN, plan());
    writeState(repo, "12", { ...state, format: "cstack-run/9" as never });
    expect(failure(() => locateRun(repo, "12"))).toBeInstanceOf(RunStateError);
  });
});

describe("planOfRun", () => {
  it("gives the real path and the relative path of the plan of the run", () => {
    const { repo } = setup();
    createRun(repo, "12", "#12", PLAN, plan());
    expect(planOfRun(locateRun(repo, "12"))).toEqual({ path: join(repo, PLAN), relative: PLAN });
  });

  it("exits with 3 when the state names no plan file", () => {
    const { repo } = setup();
    const state = createRun(repo, "12", "#12", PLAN, plan());
    delete state.plan;
    writeFileAtomic(join(runFolder(repo, "12"), "state.json"), JSON.stringify(state));
    const error = failure(() => planOfRun(locateRun(repo, "12")));
    expect((error as RunLocationError).exitCode).toBe(3);
    expect(error.message).toBe(`The run "12" has no plan file in its state.`);
  });

  it("exits with 3 for a plan file that is missing, unreadable or outside the repository", () => {
    const { repo } = setup();
    const state = createRun(repo, "12", "#12", "docs/plans/none.md", plan());
    expect((failure(() => planOfRun(locateRun(repo, "12"))) as RunLocationError).exitCode).toBe(3);
    writeState(repo, "12", { ...state, plan: "docs" });
    expect((failure(() => planOfRun(locateRun(repo, "12"))) as RunLocationError).exitCode).toBe(3);
    writeState(repo, "12", { ...state, plan: "../outside.md" });
    expect((failure(() => planOfRun(locateRun(repo, "12"))) as RunLocationError).exitCode).toBe(3);
  });
});

describe("planOfFlag", () => {
  it("returns the real path and a relative path with forward slashes", () => {
    const { repo, sub } = setup();
    writeFileSync(join(sub, "p.md"), "# p\n");
    expect(planOfFlag(sub, repo, "../docs/plans/x.md")).toEqual({ path: join(repo, PLAN), relative: PLAN });
    expect(planOfFlag(sub, repo, "p.md").relative).toBe("sub/p.md");
  });

  it("follows symbolic links before it compares paths", () => {
    const { base, repo } = setup();
    symlinkSync(join(base, "outside.md"), join(repo, "link.md"));
    expect((failure(() => planOfFlag(repo, repo, "link.md")) as RunLocationError).exitCode).toBe(2);
  });

  it("refuses a plan path outside the repository with exit code 2", () => {
    const { base, repo } = setup();
    expect((failure(() => planOfFlag(repo, repo, "../outside.md")) as RunLocationError).exitCode).toBe(2);
    expect((failure(() => planOfFlag(repo, repo, join(base, "outside.md"))) as RunLocationError).exitCode).toBe(2);
    expect((failure(() => planOfFlag(repo, repo, "../missing.md")) as RunLocationError).exitCode).toBe(2);
  });

  it("gives exit code 3 for a missing plan file inside the repository", () => {
    const { repo } = setup();
    expect((failure(() => planOfFlag(repo, repo, "docs/plans/none.md")) as RunLocationError).exitCode).toBe(3);
    expect((failure(() => planOfFlag(repo, repo, "docs")) as RunLocationError).exitCode).toBe(3);
  });
});
