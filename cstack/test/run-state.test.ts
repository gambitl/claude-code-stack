import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readPlan } from "../src/plan/read.js";
import {
  RUN_FORMAT,
  RunStateError,
  createRun,
  currentRunPath,
  readCurrentRun,
  readState,
  recordBranches,
  runFolder,
  runName,
  waitingStop,
  writeCurrentRun,
  writeFileAtomic,
  writeState,
} from "../src/run-state.js";

const git = (cwd: string, ...args: string[]) =>
  execFileSync(
    "git",
    ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args],
    { cwd, encoding: "utf8" },
  ).trim();

const PLAN = "docs/plans/2026-11-18-13-example.md";

function setup() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "cstack-run-")));
  const main = join(base, "main");
  mkdirSync(main);
  git(main, "init", "-b", "main");
  writeFileSync(join(main, "f.txt"), "x");
  git(main, "add", "f.txt");
  git(main, "commit", "-m", "chore: start");
  const linked = join(base, "linked");
  git(main, "worktree", "add", "-b", "other", linked);
  mkdirSync(join(main, "sub"));
  return { main, linked, sub: join(main, "sub") };
}

const approved = () => readPlan(readFileSync(new URL("./fixtures/plans/approved.md", import.meta.url), "utf8"));
const ready = () => readPlan(readFileSync(new URL("./fixtures/plans/ready-for-review.md", import.meta.url), "utf8"));

describe("run folder and current-run file", () => {
  it("gives one run folder to every worktree and a current-run file to each", () => {
    const { main, linked, sub } = setup();
    const a = runFolder(main, "13");
    expect(runFolder(sub, "13")).toBe(a);
    expect(runFolder(linked, "13")).toBe(a);
    expect(a).toBe(join(main, ".git", "cstack", "runs", "13"));
    const c1 = currentRunPath(main);
    const c2 = currentRunPath(linked);
    expect(c1).not.toBe(c2);
    expect(currentRunPath(sub)).toBe(c1);
    writeCurrentRun(main, "13");
    expect(readCurrentRun(main)).toBe("13");
    expect(readCurrentRun(linked)).toBeUndefined();
    writeCurrentRun(linked, "#14");
    expect(readCurrentRun(linked)).toBe("14");
    expect(readCurrentRun(sub)).toBe("13");
  });

  it("refuses a run name with a space, a slash or a double dot", () => {
    const { main } = setup();
    for (const bad of ["a b", "docs/plans/a", "a.md", "-a", "../hooks"]) {
      expect(() => runFolder(main, bad)).toThrow(RunStateError);
    }
    try {
      runFolder(main, "a b");
    } catch (e) {
      expect((e as RunStateError).exitCode).toBe(3);
    }
  });

  it("refuses to run outside a git repository", () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "cstack-nogit-")));
    expect(() => runFolder(dir, "13")).toThrow(RunStateError);
  });
});

describe("state file", () => {
  it("refuses another format and names the cstack version that wrote it", () => {
    const { main } = setup();
    const dir = runFolder(main, "13");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, "state.json"),
      JSON.stringify({ format: "cstack-run/9", writtenBy: "9.0.0", plan: PLAN, phases: {} }),
    );
    let error: unknown;
    try {
      readState(main, "13");
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(RunStateError);
    expect((error as RunStateError).exitCode).toBe(3);
    expect((error as RunStateError).message).toContain("cstack 9.0.0");
    expect((error as RunStateError).message).toContain(RUN_FORMAT);
  });

  it("refuses a state file that is not valid JSON", () => {
    const { main } = setup();
    const dir = runFolder(main, "13");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "state.json"), "{nope");
    expect(() => readState(main, "13")).toThrow(RunStateError);
  });

  it("returns undefined when the run does not exist", () => {
    const { main } = setup();
    expect(readState(main, "13")).toBeUndefined();
  });
});

describe("createRun", () => {
  it("marks the five planning phases done at the approval time", () => {
    const { main } = setup();
    const state = createRun(main, "13", "#13", PLAN, approved());
    expect(state.format).toBe(RUN_FORMAT);
    expect(state.plan).toBe(PLAN);
    expect(Object.keys(state.phases)).toEqual(["ticket", "dependencies", "code-map", "questions", "plan"]);
    for (const phase of Object.values(state.phases)) {
      expect(phase.doneAt).toBe("2026-11-18T14:32:05+01:00");
    }
    expect(readState(main, "13")).toEqual(state);
  });

  it("starts with no phase done when the plan is not approved", () => {
    const { main } = setup();
    const plan = approved();
    plan.header["Approved at"] = "not yet";
    expect(createRun(main, "13", "#13", PLAN, plan).phases).toEqual({});
  });

  it("keeps a run that already exists", () => {
    const { main, linked } = setup();
    const first = createRun(main, "13", "#13", PLAN, approved());
    const again = createRun(linked, "13", "#13", PLAN, ready());
    expect(again).toEqual(first);
  });

  it("leaves no temporary file behind", () => {
    const { main } = setup();
    createRun(main, "13", "#13", PLAN, approved());
    writeCurrentRun(main, "13");
    writeFileAtomic(join(runFolder(main, "13"), "units", "1", "red.log"), "log");
    expect(readdirSync(runFolder(main, "13"))).toEqual(["state.json", "units"]);
    expect(readdirSync(join(runFolder(main, "13"), "units", "1"))).toEqual(["red.log"]);
    expect(readdirSync(join(main, ".git", "cstack"))).toEqual(["current-run", "runs"]);
  });
});

describe("runName", () => {
  it("removes one leading # and keeps a key like ABC-12", () => {
    expect(runName("#245")).toBe("245");
    expect(runName("245")).toBe("245");
    expect(runName("ABC-12")).toBe("ABC-12");
  });

  it.each([
    "#1/2",
    "../hooks",
    "..",
    "a..b",
    "a b",
    "x.md",
    "#",
    "##5",
    "",
    "https://github.com/owner/repo/issues/12",
    "a".repeat(33),
  ])("refuses %j with exit code 3 and a message that gives examples", (value) => {
    let error: unknown;
    try {
      runName(value);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(RunStateError);
    expect((error as RunStateError).exitCode).toBe(3);
    expect((error as RunStateError).message).toContain("'#12', 12 or ABC-12");
  });

  it("accepts a name of 32 characters", () => {
    expect(runName("a".repeat(32))).toBe("a".repeat(32));
  });
});

describe("the run state of a run named after its ticket", () => {
  it("gives the run 245 one folder in the main worktree and in a linked worktree", () => {
    const { main, linked } = setup();
    const folder = join(main, ".git", "cstack", "runs", "245");
    expect(runFolder(main, "245")).toBe(folder);
    expect(runFolder(linked, "245")).toBe(folder);
    expect(runFolder(main, "#245")).toBe(folder);
  });

  it("writes cstack-run/2 with the run name, the ticket key and the plan path", () => {
    const { main } = setup();
    const state = createRun(main, "245", "#245", PLAN, approved());
    expect(state.format).toBe("cstack-run/2");
    expect(state.run).toBe("245");
    expect(state.ticket).toBe("#245");
    expect(state.plan).toBe(PLAN);
    const onDisk = JSON.parse(readFileSync(join(runFolder(main, "245"), "state.json"), "utf8"));
    expect(onDisk).toMatchObject({ format: "cstack-run/2", run: "245", ticket: "#245", plan: PLAN });
    writeCurrentRun(main, "245");
    expect(readFileSync(currentRunPath(main), "utf8")).toBe("245\n");
    expect(readCurrentRun(main)).toBe("245");
  });

  it("refuses a state file of cstack-run/1 with exit code 3 and names the version that wrote it", () => {
    const { main } = setup();
    const dir = runFolder(main, "245");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "state.json"), JSON.stringify({ format: "cstack-run/1", writtenBy: "0.6.1", plan: PLAN, phases: {} }));
    let error: unknown;
    try {
      readState(main, "245");
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(RunStateError);
    expect((error as RunStateError).exitCode).toBe(3);
    expect((error as RunStateError).message).toContain("has the format cstack-run/1, which cstack 0.6.1 wrote");
    expect((error as RunStateError).message).toContain("Finish that run with cstack 0.6.1.");
  });

  it("names cstack 0.7.0 when a state file of cstack-run/1 has no writtenBy", () => {
    const { main } = setup();
    const dir = runFolder(main, "245");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "state.json"), JSON.stringify({ format: "cstack-run/1", plan: PLAN, phases: {} }));
    expect(() => readState(main, "245")).toThrow(/which cstack 0\.7\.0 wrote/);
  });

  it("refuses a current-run file that names a plan file, as a run of version 1", () => {
    const { main } = setup();
    writeFileAtomic(currentRunPath(main), "x.md\n");
    let error: unknown;
    try {
      readCurrentRun(main);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(RunStateError);
    expect((error as RunStateError).exitCode).toBe(3);
    expect((error as RunStateError).message).toContain('names the plan file "x.md", so its run comes from cstack 0.7.0 or earlier');
  });
});

describe("the records of the run state", () => {
  const base = { format: RUN_FORMAT, writtenBy: "0.0.0", run: "7", ticket: "#7", phases: {} } as const;

  it("reads a state written without the new fields as having none of them", () => {
    const { main } = setup();
    writeState(main, "7", { ...base });
    const state = readState(main, "7")!;
    expect(state.stops).toBeUndefined();
    expect(state.verdicts).toBeUndefined();
    expect(state.noNewBehaviour).toBeUndefined();
    expect(state.branch).toBeUndefined();
    expect(waitingStop(state)).toBeUndefined();
  });

  it("gives the second stop from waitingStop() when the first one is answered", () => {
    const stops = [
      { number: 1, time: "t1", topic: "security", question: "q1", answer: { time: "t2", text: "a1" } },
      { number: 2, time: "t3", topic: "blocked", question: "q2" },
    ] as const;
    expect(waitingStop({ ...base, stops: [...stops] })?.number).toBe(2);
  });

  it("keeps a stop, a verdict, the line no new behaviour and the branches through write and read", () => {
    const { main } = setup();
    const records = {
      stops: [{ number: 1, time: "t1", topic: "architecture", question: "q", moment: "before-code", answer: { time: "t2", text: "a" } }],
      verdicts: [{ moment: "after-build", value: "go", time: "t3", text: "fine" }],
      noNewBehaviour: { reason: "only a doc", time: "t4" },
    } as const;
    writeState(main, "7", { ...base, ...records } as never);
    recordBranches(main, "7", "feature", "main");
    const state = readState(main, "7")!;
    expect(state.stops).toEqual(records.stops);
    expect(state.verdicts).toEqual(records.verdicts);
    expect(state.noNewBehaviour).toEqual(records.noNewBehaviour);
    expect(state.branch).toBe("feature");
    expect(state.targetBranch).toBe("main");
  });

  it("refuses recordBranches() on a run that does not exist, with exit code 3", () => {
    const { main } = setup();
    expect.assertions(3);
    try {
      recordBranches(main, "99", "a", "b");
    } catch (error) {
      expect(error).toBeInstanceOf(RunStateError);
      expect((error as RunStateError).exitCode).toBe(3);
      expect((error as RunStateError).message).toBe("The run 99 does not exist.");
    }
  });
});
