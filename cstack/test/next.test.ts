import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { next } from "../src/commands/next.js";
import { TRACE_FILE } from "../src/hook/trace.js";
import { PAGE_FILE, PAGE_FOLDER } from "../src/page/store.js";
import { saveReport } from "../src/report/reports.js";
import { createRun, currentRunPath, readState, runFolder, writeCurrentRun, writeState, type RunState } from "../src/run-state.js";
import { collect, commitPlan, git, makeRepo } from "./helpers/plan-repo.js";

const packageRoot = join(import.meta.dirname, "fixtures/next");
const NOW = () => new Date("2026-11-19T09:00:00.000Z");
const RUN = "1";

async function run(cwd: string, ...args: string[]) {
  const { out, io } = collect();
  const code = await next(args, io, { cwd, packageRoot, now: NOW });
  return { code, ...out };
}
async function runAt(cwd: string, iso: string, ...args: string[]) {
  const { out, io } = collect();
  const code = await next(args, io, { cwd, packageRoot, now: () => new Date(iso) });
  return { code, ...out };
}

/** Writes the trace of the hook in the run folder, and creates the folder when it is missing. */
function writeTrace(dir: string, run: string = RUN): void {
  mkdirSync(runFolder(dir, run), { recursive: true });
  writeFileSync(join(runFolder(dir, run), TRACE_FILE), "{}\n");
}
/** Creates the run `1`, points the worktree at it, and marks the given phases done. */
function begin(dir: string, done: string[] = [], patch: Partial<RunState> = {}): void {
  const state = createRun(dir, RUN, "#1");
  const phases: RunState["phases"] = {};
  for (const name of done) phases[name as keyof RunState["phases"]] = { startedAt: "2026-11-19T07:00:00.000Z", doneAt: "2026-11-19T07:00:00.000Z" };
  writeState(dir, RUN, { ...state, phases, ...patch });
  writeCurrentRun(dir, RUN);
}
const PAGE = ["# Page: a page", "", "## Sourced facts", "", "none", "", "## Decisions taken alone", "", "none", "", "## Pull request", "", "not yet", ""].join("\n");
function storePage(dir: string, text = PAGE): void {
  mkdirSync(join(runFolder(dir, RUN), PAGE_FOLDER), { recursive: true });
  writeFileSync(join(runFolder(dir, RUN), PAGE_FOLDER, PAGE_FILE), text);
}
/** Checks out a branch of the run, and gives the repository the default branch `main` that `git init` does not write. */
function onRunBranch(dir: string, name = "run-branch"): void {
  git(dir, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main");
  git(dir, "checkout", "-b", name);
}
const goBefore = { moment: "before-code", value: "go", time: "2026-11-19T07:30:00.000Z", text: "ok" } as const;
const markers = (text: string) => text.match(/marker-[a-z-]+/g) ?? [];

describe("cstack next", () => {
  it("prints the run line and the understand guide in a fresh repository, and records nothing", async () => {
    const dir = makeRepo();
    const result = await run(dir);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Run: none yet. Phase 1 of 4: understand, in the lead session.");
    expect(markers(result.stdout)).toEqual(["marker-understand"]);
    expect(existsSync(join(dir, ".git", "cstack"))).toBe(false);
  });

  it("prints a guide that starts with a block-like comment as it is", async () => {
    const root = mkdtempSync(join(tmpdir(), "cstack-next-"));
    try {
      mkdirSync(join(root, "guides", "resolve-issue"), { recursive: true });
      const text = "<!-- mandatory steps\ncommand: cstack next\n-->\n\nGuide of understand. marker-understand\n";
      writeFileSync(join(root, "guides", "resolve-issue", "understand.md"), text);
      const dir = makeRepo();
      const { out, io } = collect();
      const code = await next([], io, { cwd: dir, packageRoot: root, now: NOW });
      expect(code).toBe(0);
      expect(out.stdout).toContain("Run: none yet.");
      expect(out.stdout.endsWith(text)).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("--run creates the run, points the worktree at it, prints the understand guide and records its start", async () => {
    const dir = makeRepo();
    const result = await run(dir, "--run", "#1");
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Run: 1. Phase 1 of 4: understand, in the lead session.");
    expect(markers(result.stdout)).toEqual(["marker-understand"]);
    const state = readState(dir, RUN);
    expect(state?.ticket).toBe("#1");
    expect(state && "plan" in state).toBe(false);
    expect(state?.phases).toEqual({ understand: { startedAt: "2026-11-19T09:00:00.000Z" } });
    expect(readFileSync(currentRunPath(dir), "utf8")).toBe("1\n");
  });

  it("ignores a committed plan: with no flag it prints no run and the understand guide, and writes nothing", async () => {
    const dir = makeRepo();
    commitPlan(dir, "# Plan\n\nStatus: ready for review\n", "docs/plans/only.md");
    const result = await run(dir);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Run: none yet.");
    expect(markers(result.stdout)).toEqual(["marker-understand"]);
    expect(existsSync(join(dir, ".git", "cstack"))).toBe(false);
  });

  it("writes the start of a phase only once, so a second call keeps the first time", async () => {
    const dir = makeRepo();
    await runAt(dir, "2026-11-19T09:00:00.000Z", "--run", "#1");
    await runAt(dir, "2026-11-19T10:30:00.000Z");
    expect(readState(dir, RUN)?.phases.understand?.startedAt).toBe("2026-11-19T09:00:00.000Z");
  });

  it("uses the current run without --run", async () => {
    const dir = makeRepo();
    begin(dir, ["understand"]);
    const result = await run(dir);
    expect(result.stdout).toContain("Run: 1. Phase 2 of 4: check, in the lead session.");
  });

  it("refuses a run name that is not usable with exit 3, and writes no file", async () => {
    const dir = makeRepo();
    const result = await run(dir, "--run", "../hooks");
    expect(result.code).toBe(3);
    expect(result.stderr).toContain("is not a usable run name");
    expect(existsSync(join(dir, ".git", "cstack"))).toBe(false);
  });

  it("exits with 2 for --plan, which cstack next no longer takes", async () => {
    const dir = makeRepo();
    const result = await run(dir, "--plan", "x");
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("Usage: cstack next [--done <phase>] [--phase <phase>] [--run <name>] [--target <branch>] [--new]");
    expect(existsSync(join(dir, ".git", "cstack"))).toBe(false);
  });

  it("refuses an unknown phase with exit 2 and lists the four names", async () => {
    const dir = makeRepo();
    const result = await run(dir, "--phase", "ticket");
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("The phases are: understand, check, build, deliver");
  });

  it("treats mixed flags as usage errors", async () => {
    const dir = makeRepo();
    expect((await run(dir, "--done", "check", "--phase", "check")).code).toBe(2);
    expect((await run(dir, "--new", "--run", "x")).code).toBe(2);
  });

  it("--done without any run exits with 2", async () => {
    const dir = makeRepo();
    expect((await run(dir, "--done", "understand")).code).toBe(2);
  });

  it("--new deletes current-run, keeps the run folder and prints the understand guide", async () => {
    const dir = makeRepo();
    begin(dir);
    const result = await run(dir, "--new");
    expect(result.code).toBe(0);
    expect(markers(result.stdout)).toEqual(["marker-understand"]);
    expect(existsSync(currentRunPath(dir))).toBe(false);
    expect(existsSync(runFolder(dir, RUN))).toBe(true);
  });

  it("--done understand closes the phase with no check, and prints the check guide in the same call", async () => {
    const dir = makeRepo();
    begin(dir);
    const result = await run(dir, "--done", "understand");
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Phase 2 of 4: check, in the lead session.");
    expect(markers(result.stdout)).toEqual(["marker-check"]);
    expect(result.stdout).not.toContain("executor");
    const phases = readState(dir, RUN)?.phases;
    expect(phases?.understand?.doneAt).toBe("2026-11-19T09:00:00.000Z");
    expect(phases?.check?.startedAt).toBe("2026-11-19T09:00:00.000Z");
  });

  it("says that a phase is already done, and prints the next guide", async () => {
    const dir = makeRepo();
    begin(dir, ["understand"]);
    const result = await run(dir, "--done", "understand");
    expect(result.stdout).toContain("understand is already done.\n");
    expect(markers(result.stdout)).toEqual(["marker-check"]);
  });

  it("refuses --phase build while the check phase is not done", async () => {
    const dir = makeRepo();
    begin(dir, ["understand"]);
    writeTrace(dir);
    const result = await run(dir, "--phase", "build");
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("The phase check is not done.");
    expect(result.stdout).toBe("");
    expect(readState(dir, RUN)?.phases.build?.startedAt).toBeUndefined();
  });

  describe("the close of the check phase", () => {
    const close = (dir: string) => run(dir, "--done", "check");
    const refusal = (stderr: string) => stderr.replace("cstack: the phase check cannot be closed.\n", "");
    const closed = (dir: string) => readState(dir, RUN)?.phases.check?.doneAt;

    it("refuses with no stored page and no verdict, and names both parts, one per line", async () => {
      const dir = makeRepo();
      begin(dir, ["understand"]);
      writeTrace(dir);
      onRunBranch(dir);
      const result = await close(dir);
      expect(result.code).toBe(1);
      expect(result.stderr).toBe(
        "cstack: the phase check cannot be closed.\n" +
          "The run has no stored page. Write the page in a folder of its own outside the worktree, then run `cstack page save <file> --run 1`.\n" +
          "The CTO advisor has recorded no verdict of the moment `before-code`. Launch it as the guide of the check phase says.\n",
      );
      expect(closed(dir)).toBeUndefined();
    });

    it("refuses a page fact whose quoted text differs from its line, with the line of the fact", async () => {
      const dir = makeRepo();
      begin(dir, ["understand"], { verdicts: [goBefore] });
      storePage(dir, PAGE.replace("none", '- A fact. Source: `README.md`, line 1: "not there"'));
      writeTrace(dir);
      onRunBranch(dir);
      const result = await close(dir);
      expect(result.code).toBe(1);
      expect(refusal(result.stderr)).toBe("The fact at line 5 of the page: line 1 of `README.md` does not hold the quoted text.\n");
    });

    it("refuses a newest verdict send-back", async () => {
      const dir = makeRepo();
      begin(dir, ["understand"], { verdicts: [{ ...goBefore, value: "send-back" }] });
      storePage(dir);
      const result = await close(dir);
      expect(result.code).toBe(1);
      expect(refusal(result.stderr)).toContain("The newest verdict of the moment `before-code` is `send-back`.");
    });

    it("refuses a verdict stop whose stop waits, and passes once the stop has an answer", async () => {
      const dir = makeRepo();
      const stop = { number: 1, time: "2026-11-19T07:30:00.000Z", topic: "architecture", question: "q", moment: "before-code" } as const;
      begin(dir, ["understand"], { verdicts: [{ ...goBefore, value: "stop", time: "2026-11-19T07:31:00.000Z", stop: 1 }], stops: [stop] });
      onRunBranch(dir);
      storePage(dir);
      writeTrace(dir);
      const refused = await close(dir);
      expect(refused.code).toBe(1);
      expect(refusal(refused.stderr)).toBe(
        "Stop 1 (topic architecture) waits for an answer. Record the answer of the user with `cstack report submit answer --run 1`.\n",
      );
      writeState(dir, RUN, { ...readState(dir, RUN)!, stops: [{ ...stop, answer: { time: "2026-11-19T08:00:00.000Z", text: "go" } }] });
      expect((await close(dir)).code).toBe(0);
      expect(closed(dir)).toBe("2026-11-19T09:00:00.000Z");
    });

    it("passes with an answered stop advisor-failed and no verdict, and prints the build guide with the trace of the hook", async () => {
      const dir = makeRepo();
      begin(dir, ["understand"], {
        stops: [{ number: 1, time: "2026-11-19T07:30:00.000Z", topic: "advisor-failed", question: "q", answer: { time: "2026-11-19T08:00:00.000Z", text: "go on" } }],
      });
      onRunBranch(dir);
      storePage(dir);
      writeTrace(dir);
      const result = await close(dir);
      expect(result.code).toBe(0);
      expect(result.stdout).toContain("Phase 3 of 4: build, in the builder and lead session.");
      expect(markers(result.stdout)).toEqual(["marker-build"]);
    });

    it("refuses a verdict send-back that comes after an answered stop advisor-failed", async () => {
      const dir = makeRepo();
      begin(dir, ["understand"], {
        verdicts: [{ ...goBefore, value: "send-back", time: "2026-11-19T08:30:00.000Z" }],
        stops: [{ number: 1, time: "2026-11-19T07:30:00.000Z", topic: "advisor-failed", question: "q", answer: { time: "2026-11-19T08:00:00.000Z", text: "go on" } }],
      });
      storePage(dir);
      const result = await close(dir);
      expect(result.code).toBe(1);
      expect(refusal(result.stderr)).toContain("`send-back`");
    });

    it("closes with a verdict go, then refuses to start the build without the trace of the hook", async () => {
      const dir = makeRepo();
      onRunBranch(dir);
      begin(dir, ["understand"], { verdicts: [goBefore] });
      storePage(dir);
      const result = await close(dir);
      expect(result.code).toBe(1);
      expect(result.stdout).toBe("check is done.\n");
      expect(result.stderr).toContain("cstack: the phase build cannot start.\nThe hook of the resolve-issue plugin has not run in this run, so nothing guards the build.\n");
      expect(closed(dir)).toBe("2026-11-19T09:00:00.000Z");
    });
  });

  describe("the branches at the close of the check phase", () => {
    const passing = (dir: string) => {
      begin(dir, ["understand"], { verdicts: [goBefore] });
      storePage(dir);
      writeTrace(dir);
    };
    const close = (dir: string, ...extra: string[]) => run(dir, "--done", "check", ...extra);
    const state = (dir: string) => readState(dir, RUN)!;

    it("records the checked-out branch and the default branch when the close passes", async () => {
      const dir = makeRepo();
      passing(dir);
      onRunBranch(dir);
      expect((await close(dir)).code).toBe(0);
      expect(state(dir).branch).toBe("run-branch");
      expect(state(dir).targetBranch).toBe("main");
    });

    it("lets --target win over the default branch", async () => {
      const dir = makeRepo();
      passing(dir);
      onRunBranch(dir);
      expect((await close(dir, "--target", "develop")).code).toBe(0);
      expect(state(dir).targetBranch).toBe("develop");
    });

    it("accepts --target when the repository has no default branch", async () => {
      const dir = makeRepo();
      passing(dir);
      git(dir, "checkout", "-b", "run-branch");
      expect((await close(dir, "--target", "main")).code).toBe(0);
      expect(state(dir).targetBranch).toBe("main");
    });

    it("refuses a detached HEAD and records no branch", async () => {
      const dir = makeRepo();
      passing(dir);
      onRunBranch(dir);
      git(dir, "checkout", "--detach");
      const result = await close(dir);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain("No branch is checked out. Check out the branch of the run, then close the check phase again.\n");
      expect(state(dir).branch).toBeUndefined();
      expect(state(dir).phases.check?.doneAt).toBeUndefined();
    });

    it("refuses when the checked-out branch is the target branch", async () => {
      const dir = makeRepo();
      passing(dir);
      git(dir, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main");
      const result = await close(dir);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain("The checked-out branch `main` is the target branch. Create the branch of the run, then close the check phase again.\n");
      expect(state(dir).branch).toBeUndefined();
      expect(state(dir).targetBranch).toBeUndefined();
    });

    it("refuses when the checked-out branch is the default branch, even with another --target", async () => {
      const dir = makeRepo();
      passing(dir);
      git(dir, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main");
      const result = await run(dir, "--done", "check", "--run", "1", "--target", "develop");
      expect(result.code).toBe(1);
      expect(result.stderr).toContain("The checked-out branch `main` is the default branch of the repository. Create the branch of the run, then close the check phase again.\n");
      expect(state(dir).branch).toBeUndefined();
    });

    it("refuses a --target that git accepts but that is not a plain branch name", async () => {
      const dir = makeRepo();
      passing(dir);
      onRunBranch(dir);
      const result = await run(dir, "--done", "check", "--run", "1", "--target", "@{-1}");
      expect(result.code).toBe(2);
      expect(result.stderr).toContain("The target branch `@{-1}` is not a valid branch name.");
    });

    it("refuses with no --target and no default branch", async () => {
      const dir = makeRepo();
      passing(dir);
      git(dir, "checkout", "-b", "run-branch");
      const result = await close(dir);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain(
        "cstack cannot find the default branch, because `refs/remotes/origin/HEAD` is missing. Name the target branch with `--target <branch>`.\n",
      );
      expect(state(dir).branch).toBeUndefined();
    });

    it("exits with 2 for a target that git refuses or that starts with a dash", async () => {
      const dir = makeRepo();
      passing(dir);
      onRunBranch(dir);
      for (const bad of ["a..b", "-x"]) {
        const result = await close(dir, `--target=${bad}`);
        expect(result.code).toBe(2);
        expect(result.stderr).toContain(`The target branch \`${bad}\` is not a valid branch name.`);
      }
      expect(state(dir).branch).toBeUndefined();
    });

    it("exits with 2 for --target without --done check, with the usage line", async () => {
      const dir = makeRepo();
      for (const args of [["--target", "main"], ["--done", "understand", "--target", "main"], ["--phase", "check", "--target", "main"]]) {
        const result = await run(dir, ...args);
        expect(result.code).toBe(2);
        expect(result.stderr).toContain("--target works only with --done check.");
        expect(result.stderr).toContain("Usage: cstack next [--done <phase>] [--phase <phase>] [--run <name>] [--target <branch>] [--new]");
      }
    });
  });

  describe("the build phase", () => {
    function inBuild(dir: string): string {
      begin(dir, ["understand", "check"]);
      writeTrace(dir);
      return git(dir, "rev-parse", "HEAD");
    }
    const REVIEW = "The independent reviewer found nothing.";
    const SUBMIT = "cstack report submit independent-review --run 1";

    it("starts only with the trace of the hook, and records its start once", async () => {
      const dir = makeRepo();
      begin(dir, ["understand", "check"]);
      const refused = await run(dir, "--phase", "build");
      expect(refused.code).toBe(1);
      expect(refused.stderr).toContain("The hook of the resolve-issue plugin has not run in this run, so nothing guards the build.");
      writeTrace(dir);
      const started = await run(dir, "--phase", "build");
      expect(started.code).toBe(0);
      expect(markers(started.stdout)).toEqual(["marker-build"]);
      expect(readState(dir, RUN)?.phases.build?.startedAt).toBe("2026-11-19T09:00:00.000Z");
    });

    it("refuses the close without a saved report of the reviewer, and names the run in the command", async () => {
      const dir = makeRepo();
      inBuild(dir);
      const result = await run(dir, "--done", "build");
      expect(result.code).toBe(1);
      expect(result.stderr).toContain(`No report of the independent reviewer is saved. Pipe the text of its report into \`${SUBMIT}\``);
      expect(result.stderr).not.toContain("plan file");
      expect(readState(dir, RUN)?.phases.build?.doneAt).toBeUndefined();
    });

    it("refuses a failing run of the reviewer, and prints the path of its newest report", async () => {
      const dir = makeRepo();
      const commit = inBuild(dir);
      const path = saveReport(
        { root: dir, run: RUN },
        { kind: "independent-review", text: REVIEW, commit, tests: { command: "x", exitCode: 1, timedOut: false, changed: [], output: "" } },
        new Date("2026-11-19T08:00:00.000Z"),
      );
      const result = await run(dir, "--done", "build");
      expect(result.code).toBe(1);
      expect(result.stderr).toContain("The test run of the newest report of the independent reviewer failed.");
      expect(result.stderr).toContain(`The newest report of the independent reviewer is saved in ${path}. Read it with the Read tool.`);
    });

    it("refuses a passing review while a stop waits, and names its number and topic", async () => {
      const dir = makeRepo();
      const commit = inBuild(dir);
      saveReport({ root: dir, run: RUN }, { kind: "independent-review", text: REVIEW, commit, tests: "no test commands" }, new Date("2026-11-19T08:00:00.000Z"));
      writeState(dir, RUN, { ...readState(dir, RUN)!, stops: [{ number: 1, time: "2026-11-19T08:30:00.000Z", topic: "blocked", question: "q" }] });
      const result = await run(dir, "--done", "build");
      expect(result.code).toBe(1);
      expect(result.stderr).toBe(
        "cstack: the phase build cannot be closed.\nStop 1 (topic blocked) waits for an answer. Record the answer of the user with `cstack report submit answer --run 1`.\n",
      );
    });

    it("closes with a passing review and no waiting stop, and prints the deliver guide", async () => {
      const dir = makeRepo();
      const commit = inBuild(dir);
      saveReport({ root: dir, run: RUN }, { kind: "independent-review", text: REVIEW, commit, tests: "no test commands" }, new Date("2026-11-19T08:00:00.000Z"));
      const result = await run(dir, "--done", "build");
      expect(result.code).toBe(0);
      expect(result.stdout).toContain("Phase 4 of 4: deliver, in the lead session.");
      expect(markers(result.stdout)).toEqual(["marker-deliver"]);
      expect(readState(dir, RUN)?.phases.build?.doneAt).toBe("2026-11-19T09:00:00.000Z");
    });

    it("a linked worktree joins the run with --run and closes the build for the main worktree", async () => {
      const dir = makeRepo();
      inBuild(dir);
      const wt = join(dir, "..", `wt-${Date.now()}`);
      git(dir, "worktree", "add", "-b", "feature", wt);
      const commit = git(wt, "rev-parse", "HEAD");
      saveReport({ root: wt, run: RUN }, { kind: "independent-review", text: REVIEW, commit, tests: "no test commands" }, new Date("2026-11-19T08:00:00.000Z"));
      const result = await run(wt, "--done", "build", "--run", RUN);
      expect(result.code).toBe(0);
      expect(readState(dir, RUN)?.phases.build?.doneAt).toBe("2026-11-19T09:00:00.000Z");
    });
  });

  describe("the hook warning", () => {
    const WARNING =
      "cstack next: the hook of the resolve-issue plugin has not run in this run yet, so the build will not start. Tell the user now, so that they can turn the hook on before the build starts.\n";

    it("warns once the understand phase is done and the trace is missing, and keeps the exit code", async () => {
      const dir = makeRepo();
      begin(dir);
      expect((await run(dir)).stderr).not.toContain(WARNING);
      const closing = await run(dir, "--done", "understand");
      expect(closing.stderr).not.toContain(WARNING);
      const after = await run(dir);
      expect(after.code).toBe(0);
      expect(after.stderr).toContain(WARNING);
      writeTrace(dir);
      expect((await run(dir)).stderr).not.toContain(WARNING);
    });
  });

  describe("the end of the run", () => {
    const FINISHED = ["understand", "check", "build", "deliver"];

    it("prints that the run is finished, never asks for a published report, and removes the current run", async () => {
      const dir = makeRepo();
      begin(dir, FINISHED);
      const result = await run(dir);
      expect(result.code).toBe(0);
      expect(result.stdout).toBe("Run: 1. The run is finished.\n");
      expect(existsSync(currentRunPath(dir))).toBe(false);
      expect(existsSync(runFolder(dir, RUN))).toBe(true);
    });

    it("prints the digest notice at the end of the run with ten retros and none with nine", async () => {
      for (const [count, expected] of [[10, true], [9, false]] as const) {
        const dir = makeRepo();
        mkdirSync(join(dir, "docs/retros/reviewed"), { recursive: true });
        for (let i = 0; i < count; i++) writeFileSync(join(dir, `docs/retros/r${i}.md`), "x\n");
        writeFileSync(join(dir, "docs/retros/notes.txt"), "x\n");
        for (let i = 0; i < 3; i++) writeFileSync(join(dir, `docs/retros/reviewed/o${i}.md`), "x\n");
        begin(dir, FINISHED);
        const result = await run(dir);
        expect(result.stdout.includes("## Digest due")).toBe(expected);
        if (expected) {
          expect(result.stdout).toContain("10 retrospectives are waiting in docs/retros/.");
          expect(result.stdout.endsWith("Run the digest-retros skill in a fresh session.\n")).toBe(true);
        }
        expect(existsSync(currentRunPath(dir))).toBe(false);
      }
    });

    it("never prints the digest notice while the run goes on", async () => {
      const dir = makeRepo();
      mkdirSync(join(dir, "docs/retros"), { recursive: true });
      for (let i = 0; i < 10; i++) writeFileSync(join(dir, `docs/retros/r${i}.md`), "x\n");
      begin(dir);
      expect((await run(dir, "--done", "understand")).stdout).not.toContain("Digest due");
    });
  });
});
