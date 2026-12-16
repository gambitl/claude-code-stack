import { execFileSync } from "node:child_process";
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { run } from "../src/cli.js";
import { measure } from "../src/commands/measure.js";
import type { Io } from "../src/io.js";
import { projectFolderName } from "../src/measure/sessions.js";
import { RUN_FORMAT, runFolder, writeCurrentRun, writeState, type RunState, type StopRecord } from "../src/run-state.js";

const FIXTURES = new URL("./fixtures/measure/", import.meta.url).pathname;
const made: string[] = [];

function tmp(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  made.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function collect() {
  const out = { stdout: "", stderr: "" };
  const io: Io = {
    stdout: (text) => {
      out.stdout += text;
    },
    stderr: (text) => {
      out.stderr += text;
    },
  };
  return { out, io };
}

function git(repo: string, args: string[], date?: string): string {
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.invalid",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.invalid",
  };
  if (date) {
    env.GIT_AUTHOR_DATE = date;
    env.GIT_COMMITTER_DATE = date;
  }
  return execFileSync("git", args, { cwd: repo, env, encoding: "utf8" });
}

function makeRepo(): string {
  const repo = tmp("cstack-repo-");
  git(repo, ["init", "-q", "-b", "main"]);
  return repo;
}

// The phase times of a run. A missing time is a phase that never started or ended.
function phases(understandStart: string | undefined, checkEnd: string | undefined, deliverEnd: string | undefined) {
  const times: Record<string, { startedAt?: string; doneAt?: string }> = {};
  if (understandStart) times.understand = { startedAt: understandStart, doneAt: understandStart };
  if (checkEnd) times.check = { doneAt: checkEnd };
  if (deliverEnd) times.deliver = { doneAt: deliverEnd };
  return times;
}

// The phase names understand, check and deliver are not in PhaseName until the phases of the run change, so the cast stays.
function writeRun(repo: string, times: Record<string, { startedAt?: string; doneAt?: string }>, extra: Partial<RunState> = {}, name = "12"): void {
  writeState(repo, name, { format: RUN_FORMAT, writtenBy: "0.8.0", run: name, ticket: `#${name}`, phases: times as RunState["phases"], ...extra });
}

async function measureRun(repo: string, home: string, name = "12") {
  const { out, io } = collect();
  const code = await measure(["--run", name, "--home", home], io, repo);
  return { out, code };
}

// The path as Claude Code sees it: links resolved, even when the folder is gone.
function resolved(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return join(resolved(dirname(path)), basename(path));
  }
}

function copyScenario(name: string, home: string, repo: string): void {
  const copy = (from: string, to: string) => {
    mkdirSync(to, { recursive: true });
    for (const entry of readdirSync(from, { withFileTypes: true })) {
      const source = join(from, entry.name);
      const target = join(to, entry.name);
      if (entry.isDirectory()) copy(source, target);
      else {
        const text = readFileSync(source, "utf8");
        writeFileSync(target, text.replaceAll("{{REPO}}", JSON.stringify(repo).slice(1, -1)));
      }
    }
  };
  copy(join(FIXTURES, name), home);
  // Claude Code names the project folder after the resolved working folder.
  const projects = join(home, ".claude", "projects");
  renameSync(join(projects, "-repo"), join(projects, projectFolderName(resolved(repo))));
}

describe("projectFolderName", () => {
  it("gives the name that Claude Code gives to the project folder of a path", () => {
    expect(projectFolderName("/home/user/repo.x_y")).toBe("-home-user-repo-x-y");
    expect(projectFolderName("/home/user/.config/x")).toBe("-home-user--config-x");
    expect(projectFolderName(`/home/user/${"a".repeat(240)}`)).toBe(`-home-user-${"a".repeat(189)}`);
  });
});

describe("cstack measure", () => {
  it("adds one main session, one helper and one nested helper", async () => {
    const repo = makeRepo();
    writeRun(repo, phases("2026-03-01T10:00:00+00:00", "2026-03-01T10:00:00+00:00", "2026-03-01T11:35:00+00:00"));
    const home = tmp("cstack-home-");
    copyScenario("basic", home, repo);
    const { out, io } = collect();
    const code = await measure(["--run", "12", "--home", home], io, repo);
    expect(out.stderr).toBe("");
    expect(out.stdout.split("\n")).toEqual([
      "main sessions: 1",
      "helper transcripts: 2",
      "input tokens: 27",
      "cache creation input tokens: 175",
      "cache read input tokens: 3400",
      "output tokens: 74",
      "input tokens claude-opus-5-5: 27",
      "cache creation input tokens claude-opus-5-5: 175",
      "cache read input tokens claude-opus-5-5: 3400",
      "output tokens claude-opus-5-5: 74",
      "minutes from the end of the check to the delivery, without the waits: 95",
      "stops: 0",
      "skipped lines: 0",
      "unreadable files: 0",
      "",
    ]);
    expect(code).toBe(0);
  });

  it("counts each answer once and ignores the repeated totals", async () => {
    const repo = makeRepo();
    writeRun(repo, phases("2026-03-01T10:00:00+00:00", "2026-03-01T10:00:00+00:00", "2026-03-01T11:35:00+00:00"));
    const home = tmp("cstack-home-");
    copyScenario("traps", home, repo);
    const { out, io } = collect();
    const code = await measure(["--run", "12", "--home", home], io, repo);
    expect(out.stderr).toBe("");
    expect(out.stdout.split("\n")).toEqual([
      "main sessions: 1",
      "helper transcripts: 1",
      "input tokens: 20",
      "cache creation input tokens: 122",
      "cache read input tokens: 1203",
      "output tokens: 65",
      "input tokens claude-opus-5-5: 16",
      "cache creation input tokens claude-opus-5-5: 120",
      "cache read input tokens claude-opus-5-5: 1200",
      "output tokens claude-opus-5-5: 54",
      "input tokens claude-sonnet-5-5: 3",
      "cache creation input tokens claude-sonnet-5-5: 0",
      "cache read input tokens claude-sonnet-5-5: 0",
      "output tokens claude-sonnet-5-5: 7",
      "input tokens other model: 1",
      "cache creation input tokens other model: 2",
      "cache read input tokens other model: 3",
      "output tokens other model: 4",
      "minutes from the end of the check to the delivery, without the waits: 95",
      "stops: 0",
      "skipped lines: 2",
      "unreadable files: 0",
      "",
    ]);
    expect(code).toBe(0);
  });

  describe("which sessions belong to the run", () => {
    // Writes one hand-made main session whose lines carry the given folder and times.
    function session(home: string, id: string, cwd: string, times: string[]): void {
      const dir = join(home, ".claude", "projects", projectFolderName(resolved(cwd)));
      mkdirSync(dir, { recursive: true });
      const lines = times.map((timestamp, i) =>
        JSON.stringify({
          type: "assistant",
          cwd,
          timestamp,
          message: {
            id: `${id}_${i}`,
            model: "claude-opus-5-5",
            usage: { input_tokens: 1, cache_creation_input_tokens: 2, cache_read_input_tokens: 3, output_tokens: 4 },
          },
        }),
      );
      writeFileSync(join(dir, `${id}.jsonl`), `${lines.join("\n")}\n`);
    }

    async function measureWith(setup: (home: string, repo: string) => void) {
      const repo = realpathSync(makeRepo());
      writeRun(repo, phases("2026-03-01T10:00:00+00:00", "2026-03-01T10:00:00+00:00", "2026-03-01T11:00:00+00:00"));
      const home = tmp("cstack-home-");
      setup(home, repo);
      const { out, io } = collect();
      const code = await measure(["--run", "12", "--home", home], io, repo);
      return { out, code };
    }

    const inWindow = ["2026-03-01T10:10:00.000Z", "2026-03-01T10:20:00.000Z"];

    it("ignores a plain file inside the projects folder", async () => {
      const { out, code } = await measureWith((home, repo) => {
        session(home, "a", repo, inWindow);
        writeFileSync(join(home, ".claude", "projects", ".DS_Store"), "x");
      });
      expect(out.stdout).toContain("unreadable files: 0\n");
      expect(code).toBe(0);
    });

    it("counts a helper folder it cannot open as an unreadable file", async () => {
      let helpers = "";
      try {
        const { out, code } = await measureWith((home, repo) => {
          session(home, "a", repo, inWindow);
          helpers = join(home, ".claude", "projects", projectFolderName(resolved(repo)), "a", "subagents");
          mkdirSync(helpers, { recursive: true });
          chmodSync(helpers, 0o000);
        });
        expect(out.stdout).toContain("unreadable files: 1\n");
        expect(code).toBe(1);
      } finally {
        if (helpers) chmodSync(helpers, 0o755);
      }
    });

    it("counts a session in a subfolder of the root, even one that is gone", async () => {
      const { out, code } = await measureWith((home, repo) => {
        session(home, "a", join(repo, "docs"), inWindow);
        session(home, "b", join(repo, "deleted", "folder"), inWindow);
      });
      expect(out.stdout).toContain("main sessions: 2\n");
      expect(code).toBe(0);
    });

    it("never opens a project folder named after another path, even when its session worked in the run", async () => {
      let other = "";
      try {
        const { out, code } = await measureWith((home, repo) => {
          session(home, "a", repo, inWindow);
          other = join(home, ".claude", "projects", projectFolderName(resolved(tmp("cstack-elsewhere-"))));
          mkdirSync(other, { recursive: true });
          const line = JSON.stringify({ type: "assistant", cwd: repo, timestamp: inWindow[0] });
          writeFileSync(join(other, "b.jsonl"), `${line}\n`);
          chmodSync(other, 0o000);
        });
        expect(out.stdout).toContain("main sessions: 1\n");
        expect(out.stdout).toContain("unreadable files: 0\n");
        expect(code).toBe(0);
      } finally {
        if (other) chmodSync(other, 0o755);
      }
    });

    it("ignores another folder and a sibling whose name starts with the root's name", async () => {
      const { out, code } = await measureWith((home, repo) => {
        session(home, "a", tmp("cstack-other-"), inWindow);
        session(home, "b", `${repo}-other`, inWindow);
      });
      expect(out.stdout).toContain("main sessions: 0\n");
      expect(out.stdout).toContain("output tokens: 0\n");
      expect(out.stderr).toBe("cstack measure: no main session of this run was found.\n");
      expect(code).toBe(1);
    });

    it("ignores a session after the ready moment and one before the approval", async () => {
      const { out } = await measureWith((home, repo) => {
        session(home, "late", repo, ["2026-03-01T11:30:00.000Z", "2026-03-01T11:40:00.000Z"]);
        session(home, "early", repo, ["2026-03-01T08:00:00.000Z", "2026-03-01T09:59:00.000Z"]);
        session(home, "span", repo, ["2026-03-01T09:00:00.000Z", "2026-03-01T12:00:00.000Z"]);
      });
      expect(out.stdout).toContain("main sessions: 1\n");
    });

    it("counts a session that ended before the end of the check phase, when it is inside the run", async () => {
      const repo = realpathSync(makeRepo());
      writeRun(repo, phases("2026-03-01T10:00:00+00:00", "2026-03-01T10:30:00+00:00", "2026-03-01T11:00:00+00:00"));
      const home = tmp("cstack-home-");
      session(home, "a", repo, ["2026-03-01T10:05:00.000Z", "2026-03-01T10:15:00.000Z"]);
      const { io, out } = collect();
      const code = await measure(["--run", "12", "--home", home], io, repo);
      expect(out.stdout).toContain("main sessions: 1\n");
      expect(code).toBe(0);
    });

    it("starts the sessions at the earliest phase time, even when the understand phase has no start", async () => {
      const repo = realpathSync(makeRepo());
      writeRun(repo, { understand: { doneAt: "2026-03-01T10:00:00+00:00" }, check: { doneAt: "2026-03-01T10:30:00+00:00" }, deliver: { doneAt: "2026-03-01T11:00:00+00:00" } });
      const home = tmp("cstack-home-");
      session(home, "a", repo, ["2026-03-01T09:00:00.000Z", "2026-03-01T09:59:00.000Z"]);
      session(home, "b", repo, ["2026-03-01T10:05:00.000Z", "2026-03-01T10:15:00.000Z"]);
      const { io, out } = collect();
      await measure(["--run", "12", "--home", home], io, repo);
      expect(out.stdout).toContain("main sessions: 1\n");
    });

    it("counts sessions up to now when the deliver phase never ended", async () => {
      const repo = realpathSync(makeRepo());
      writeRun(repo, phases("2026-03-01T10:00:00+00:00", "2026-03-01T10:30:00+00:00", undefined));
      const home = tmp("cstack-home-");
      session(home, "a", repo, ["2026-03-02T10:05:00.000Z", "2026-03-02T10:15:00.000Z"]);
      const { io, out } = collect();
      await measure(["--run", "12", "--home", home], io, repo);
      expect(out.stdout).toContain("main sessions: 1\n");
    });

    it("prints zeros and exits with 1 when the projects folder does not exist", async () => {
      const { out, code } = await measureWith(() => {});
      expect(out.stdout).toContain("main sessions: 0\n");
      expect(out.stdout).toContain("unreadable files: 0\n");
      expect(out.stderr).toBe("cstack measure: no main session of this run was found.\n");
      expect(code).toBe(1);
    });
  });

  describe("the minutes, the refusals and the usage errors", () => {
    function oneSession(home: string, repo: string, start: string, end: string): void {
      const dir = join(home, ".claude", "projects", projectFolderName(resolved(repo)));
      mkdirSync(dir, { recursive: true });
      const line = (timestamp: string, id: string) =>
        JSON.stringify({
          type: "assistant",
          cwd: repo,
          timestamp,
          message: { id, model: "claude-opus-5-5", usage: { input_tokens: 1, output_tokens: 4 } },
        });
      writeFileSync(join(dir, "s.jsonl"), `${line(start, "m1")}\n${line(end, "m2")}\n`);
    }

    const MINUTES = "minutes from the end of the check to the delivery, without the waits";
    const NO_RUN =
      "cstack measure: the run does not exist in this repository. A run of cstack 0.7.0 or older is measured with cstack 0.7.0.\n";
    const NO_STATE =
      "cstack measure: the run state cannot be read. A run of cstack 0.7.0 or older is measured with cstack 0.7.0.\n";

    // A check phase that ended at 10:00, a deliver phase that ended at 11:20, and one session inside the run.
    function readyRun(stops?: StopRecord[]): { repo: string; home: string } {
      const repo = realpathSync(makeRepo());
      writeRun(repo, phases("2026-03-01T09:00:00+00:00", "2026-03-01T10:00:00+00:00", "2026-03-01T11:20:00+00:00"), stops ? { stops } : {});
      const home = tmp("cstack-home-");
      oneSession(home, repo, "2026-03-01T10:10:00.000Z", "2026-03-01T10:20:00.000Z");
      return { repo, home };
    }

    const stop = (number: number, time: string, answer?: string): StopRecord => ({
      number,
      time: `2026-03-01T${time}:00+00:00`,
      topic: "architecture",
      question: "Which way?",
      ...(answer === undefined ? {} : { answer: { time: `2026-03-01T${answer}:00+00:00`, text: "This way." } }),
    });

    it("leaves out the wait of a stop that was answered 20 minutes after it opened", async () => {
      const { repo, home } = readyRun([stop(1, "10:30", "10:50")]);
      const { out, code } = await measureRun(repo, home);
      expect(out.stderr).toBe("");
      expect(out.stdout).toContain(`${MINUTES}: 60\nstops: 1\nskipped lines: 0\n`);
      expect(code).toBe(0);
    });

    it("prints the whole window and `stops: 0` for a run with no stop", async () => {
      const { repo, home } = readyRun();
      const { out, code } = await measureRun(repo, home);
      expect(out.stdout).toContain(`${MINUTES}: 80\nstops: 0\n`);
      expect(code).toBe(0);
    });

    it("changes neither figure of the minutes for a stop that was answered before the end of the check, and still counts it", async () => {
      const { repo, home } = readyRun([stop(1, "09:30", "09:50")]);
      const { out } = await measureRun(repo, home);
      expect(out.stdout).toContain(`${MINUTES}: 80\nstops: 1\n`);
    });

    it("cuts the wait of a stop that opened before the end of the check at that end", async () => {
      const { repo, home } = readyRun([stop(1, "09:50", "10:10")]);
      const { out } = await measureRun(repo, home);
      expect(out.stdout).toContain(`${MINUTES}: 70\nstops: 1\n`);
    });

    it("counts a stop with no answer until the end of the deliver phase", async () => {
      const { repo, home } = readyRun([stop(1, "11:00")]);
      const { out, code } = await measureRun(repo, home);
      expect(out.stdout).toContain(`${MINUTES}: 60\nstops: 1\n`);
      expect(code).toBe(0);
    });

    it("cuts the wait of a stop that was answered after the end of the deliver phase at that end", async () => {
      const { repo, home } = readyRun([stop(1, "11:10", "12:00")]);
      const { out } = await measureRun(repo, home);
      expect(out.stdout).toContain(`${MINUTES}: 70\nstops: 1\n`);
    });

    it("counts two waits that overlap once", async () => {
      const { repo, home } = readyRun([stop(1, "10:10", "10:40"), stop(2, "10:30", "10:50"), stop(3, "10:20", "10:25")]);
      const { out } = await measureRun(repo, home);
      expect(out.stdout).toContain(`${MINUTES}: 40\nstops: 3\n`);
    });

    it("counts a stop whose own time does not parse in `stops` and adds no wait", async () => {
      const { repo, home } = readyRun([{ ...stop(1, "10:30", "10:50"), time: "not a time" }]);
      const { out } = await measureRun(repo, home);
      expect(out.stdout).toContain(`${MINUTES}: 80\nstops: 1\n`);
    });

    it("rounds the minutes to the nearest minute", async () => {
      const repo = realpathSync(makeRepo());
      writeRun(repo, phases("2026-03-01T09:00:00+00:00", "2026-03-01T10:00:00+00:00", "2026-03-01T10:00:30+00:00"));
      const home = tmp("cstack-home-");
      oneSession(home, repo, "2026-03-01T10:00:10.000Z", "2026-03-01T10:00:20.000Z");
      const { out, code } = await measureRun(repo, home);
      expect(out.stdout).toContain(`${MINUTES}: 1\n`);
      expect(code).toBe(0);
    });

    it("prints the counts, the stops and no minutes when the deliver phase never ended", async () => {
      const repo = realpathSync(makeRepo());
      writeRun(repo, phases("2026-03-01T09:00:00+00:00", "2026-03-01T10:00:00+00:00", undefined), { stops: [stop(1, "10:30", "10:50")] });
      const home = tmp("cstack-home-");
      oneSession(home, repo, "2026-03-01T10:10:00.000Z", "2026-03-01T10:20:00.000Z");
      const { out, code } = await measureRun(repo, home);
      expect(out.stdout).toContain("main sessions: 1\n");
      expect(out.stdout).toContain("output tokens: 8\n");
      expect(out.stdout).toContain("stops: 1\n");
      expect(out.stdout).not.toContain("minutes");
      expect(out.stderr).toBe("cstack measure: the run never reached the end of the deliver phase, so the minutes are missing.\n");
      expect(code).toBe(1);
    });

    it("prints the counts, the stops and no minutes when the check phase never ended", async () => {
      const repo = realpathSync(makeRepo());
      writeRun(repo, phases("2026-03-01T09:00:00+00:00", undefined, "2026-03-01T11:20:00+00:00"));
      const home = tmp("cstack-home-");
      oneSession(home, repo, "2026-03-01T10:10:00.000Z", "2026-03-01T10:20:00.000Z");
      const { out, code } = await measureRun(repo, home);
      expect(out.stdout).toContain("main sessions: 1\n");
      expect(out.stdout).toContain("stops: 0\n");
      expect(out.stdout).not.toContain("minutes");
      expect(out.stderr).toBe("cstack measure: the check phase of the run never ended, so the minutes are missing.\n");
      expect(code).toBe(1);
    });

    it("prints only the sentence of the check phase when both phases never ended", async () => {
      const repo = realpathSync(makeRepo());
      writeRun(repo, phases("2026-03-01T09:00:00+00:00", undefined, undefined));
      const { out, code } = await measureRun(repo, tmp("cstack-home-"));
      expect(out.stderr).toContain("the check phase of the run never ended");
      expect(out.stderr).not.toContain("deliver");
      expect(code).toBe(1);
    });

    it("says so when the deliver phase ended before the check phase", async () => {
      const repo = realpathSync(makeRepo());
      writeRun(repo, phases("2026-03-01T09:00:00+00:00", "2026-03-01T11:00:00+00:00", "2026-03-01T10:00:00+00:00"));
      const home = tmp("cstack-home-");
      oneSession(home, repo, "2026-03-01T09:10:00.000Z", "2026-03-01T09:20:00.000Z");
      const { out, code } = await measureRun(repo, home);
      expect(out.stdout).toContain("main sessions: 1\n");
      expect(out.stdout).toContain("stops: 0\n");
      expect(out.stdout).not.toContain("minutes");
      expect(out.stderr).toBe("cstack measure: the deliver phase ended before the check phase, so the minutes are missing.\n");
      expect(code).toBe(1);
    });

    it("treats a phase time that does not parse as a missing time", async () => {
      const repo = realpathSync(makeRepo());
      writeRun(repo, phases("2026-03-01T09:00:00+00:00", "2026-13-01T10:00:00+00:00", "2026-03-01T11:20:00+00:00"));
      const { out, code } = await measureRun(repo, tmp("cstack-home-"));
      expect(out.stderr).toContain("the check phase of the run never ended");
      expect(code).toBe(1);
    });

    it("counts no session for a run state with no phase time, and exits with 1", async () => {
      const repo = realpathSync(makeRepo());
      writeRun(repo, {});
      const home = tmp("cstack-home-");
      oneSession(home, repo, "2026-03-01T10:10:00.000Z", "2026-03-01T10:20:00.000Z");
      const { out, code } = await measureRun(repo, home);
      expect(out.stdout).toContain("main sessions: 0\n");
      expect(out.stdout).toContain("stops: 0\n");
      expect(out.stderr).toContain("the check phase of the run never ended");
      expect(out.stderr).toContain("no main session of this run was found");
      expect(code).toBe(1);
    });

    it("reads the run of the --run flag, never the current run of the worktree", async () => {
      const { repo, home } = readyRun();
      writeRun(repo, phases("2026-03-01T09:00:00+00:00", undefined, undefined), {}, "other");
      writeCurrentRun(repo, "other");
      const { out, code } = await measureRun(repo, home);
      expect(out.stdout).toContain(`${MINUTES}: 80\n`);
      expect(code).toBe(0);
    });

    it("warns once on standard error, with a fixed sentence, when a marker of the run is left, and goes on", async () => {
      const { repo, home } = readyRun();
      for (const name of ["first-pending", "second-pending"]) {
        mkdirSync(join(runFolder(repo, "12"), name), { recursive: true });
        writeFileSync(join(runFolder(repo, "12"), name, "marker.json"), JSON.stringify({ root: "/elsewhere/zq7-secret" }));
      }
      const { out, code } = await measureRun(repo, home);
      expect(out.stderr).toBe(
        "cstack measure: Warning: a temporary patch of this run did not finish, and its files may not be back. Run cstack marker fix with the same --run to put them back.\n",
      );
      expect(out.stdout).toContain(`${MINUTES}: 80\n`);
      expect(code).toBe(0);
    });

    it("prints no warning when the run has no marker", async () => {
      const { repo, home } = readyRun();
      const { out } = await measureRun(repo, home);
      expect(out.stderr).toBe("");
    });

    it("exits with 1 and one fixed sentence, with no count, for a run that does not exist", async () => {
      const repo = realpathSync(makeRepo());
      for (const name of ["99", "#99", "../x", "a b"]) {
        const { out, code } = await measureRun(repo, tmp("cstack-home-"), name);
        expect(out.stdout).toBe("");
        expect(out.stderr).toBe(NO_RUN);
        expect(code).toBe(1);
      }
    });

    it("does not read a plan file: a committed plan with no run state is a run that does not exist", async () => {
      const repo = realpathSync(makeRepo());
      mkdirSync(join(repo, "docs/plans"), { recursive: true });
      writeFileSync(join(repo, "docs/plans/plan.md"), "# Plan\n\nStatus: ready for review\n\n## Ticket\n");
      git(repo, ["add", "."]);
      git(repo, ["commit", "-q", "-m", "plan"], "2026-03-01T10:00:00+00:00");
      const { out, code } = await measureRun(repo, tmp("cstack-home-"));
      expect(out.stdout).toBe("");
      expect(out.stderr).toBe(NO_RUN);
      expect(code).toBe(1);
    });

    it("gives the same output for a run state that names a plan, committed or missing", async () => {
      const plain = readyRun();
      const base = await measureRun(plain.repo, plain.home);
      for (const committed of [false, true]) {
        const { repo, home } = readyRun();
        if (committed) {
          mkdirSync(join(repo, "docs/plans"), { recursive: true });
          writeFileSync(join(repo, "docs/plans/plan.md"), "# Plan\n\nStatus: ready for review\n");
          git(repo, ["add", "."]);
          git(repo, ["commit", "-q", "-m", "plan"], "2026-03-01T10:00:00+00:00");
        }
        writeRun(repo, phases("2026-03-01T09:00:00+00:00", "2026-03-01T10:00:00+00:00", "2026-03-01T11:20:00+00:00"), { plan: "docs/plans/plan.md" } as never);
        const { out, code } = await measureRun(repo, home);
        expect(out).toEqual(base.out);
        expect(code).toBe(base.code);
      }
    });

    it("exits with 1 and one fixed sentence for a run state that cannot be read", async () => {
      const repo = realpathSync(makeRepo());
      const folder = runFolder(repo, "12");
      mkdirSync(folder, { recursive: true });
      const cases = [
        JSON.stringify({ format: "cstack-run/1", writtenBy: "0.7.0", run: "12" }),
        "{ not json zq7-secret",
        JSON.stringify({ format: "cstack-run/9" }),
      ];
      for (const text of cases) {
        writeFileSync(join(folder, "state.json"), text);
        const { out, code } = await measureRun(repo, tmp("cstack-home-"));
        expect(out.stdout).toBe("");
        expect(out.stderr).toBe(NO_STATE);
        expect(code).toBe(1);
      }
    });

    it("exits with 1 and one fixed sentence, with no path, outside a git repository", async () => {
      const outside = realpathSync(tmp("cstack-outside-"));
      const { out, code } = await measureRun(outside, tmp("cstack-home-"));
      expect(out.stdout).toBe("");
      expect(out.stderr).toBe("cstack measure: this folder is not inside a git repository.\n");
      expect(out.stderr).not.toContain(outside);
      expect(code).toBe(1);
    });

    it("exits with 2 and the usage line for a missing --run and for a wrong command line, before it reads git", async () => {
      const outside = realpathSync(tmp("cstack-outside-"));
      const USAGE = "Usage: cstack measure --run <name> [--home <folder>]\n";
      for (const [args, first] of [
        [["measure"], "cstack measure: give the run with --run <name>.\n"],
        [["measure", "--home", "x"], "cstack measure: give the run with --run <name>.\n"],
        [["measure", "--run", "12", "a.md"], "cstack measure: the command line is wrong.\n"],
        [["measure", "a.md"], "cstack measure: the command line is wrong.\n"],
        [["measure", "--run", "12", "--nope"], "cstack measure: the command line is wrong.\n"],
        [["measure", "--run"], "cstack measure: the command line is wrong.\n"],
        [["measure", "--run", "12", "--home"], "cstack measure: the command line is wrong.\n"],
      ] as [string[], string][]) {
        const { out, io } = collect();
        const code = await measure(args.slice(1), io, outside);
        expect(out.stdout).toBe("");
        expect(out.stderr).toBe(first + USAGE);
        expect(code).toBe(2);
      }
    });

    it("goes through the command table with the same usage line", async () => {
      const { out, io } = collect();
      const code = await run(["measure", "--nope"], io);
      expect(code).toBe(2);
      expect(out.stderr).toContain("Usage: cstack measure --run <name> [--home <folder>]\n");
    });
  });

  describe("nothing private leaves the command", () => {
    const MARKER = "ZQ7-PRIVATE-MARKER-41";
    const ALLOWED = [
      /^(main sessions|helper transcripts|minutes from the end of the check to the delivery, without the waits|stops|skipped lines|unreadable files): \d+$/,
      /^(input tokens|cache creation input tokens|cache read input tokens|output tokens)( (claude-[a-z0-9.-]+|other model))?: \d+$/,
    ];

    function setup(): { repo: string; home: string } {
      const repo = makeRepo();
      writeRun(repo, phases("2026-03-01T10:00:00+00:00", "2026-03-01T10:00:00+00:00", "2026-03-01T11:35:00+00:00"), {
        stops: [{ number: 1, time: "2026-03-01T10:30:00+00:00", topic: "security", question: MARKER, answer: { time: "2026-03-01T10:40:00+00:00", text: MARKER } }],
      });
      const home = tmp("cstack-home-");
      copyScenario("private", home, repo);
      return { repo, home };
    }

    function listing(dir: string): Record<string, string> {
      const found: Record<string, string> = {};
      const walk = (path: string) => {
        for (const entry of readdirSync(path, { withFileTypes: true })) {
          const full = join(path, entry.name);
          if (entry.isDirectory()) walk(full);
          else found[full.slice(dir.length)] = readFileSync(full, "utf8");
        }
      };
      walk(dir);
      return found;
    }

    it("prints only fixed labels and digits, and never the marker", async () => {
      const { repo, home } = setup();
      const { out, io } = collect();
      const code = await measure(["--run", "12", "--home", home], io, repo);
      expect(code).toBe(0);
      expect(out.stdout + out.stderr).not.toContain(MARKER);
      const lines = out.stdout.trimEnd().split("\n");
      expect(lines.length).toBeGreaterThan(5);
      for (const line of lines) expect(ALLOWED.some((pattern) => pattern.test(line))).toBe(true);
      expect(out.stdout).toContain("input tokens other model: 4");
    });

    it("counts an unreadable helper, says so in a fixed sentence and leaks no path", async () => {
      const { repo, home } = setup();
      const helper = join(home, ".claude/projects", projectFolderName(resolved(repo)), "main1/subagents/agent-p2.jsonl");
      chmodSync(helper, 0o000);
      try {
        const { out, io } = collect();
        const code = await measure(["--run", "12", "--home", home], io, repo);
        expect(code).toBe(1);
        expect(out.stdout).toContain("unreadable files: 1");
        expect(out.stderr).toBe("cstack measure: some files could not be read and were left out of the counts.\n");
        for (const text of [out.stdout, out.stderr]) {
          expect(text).not.toContain(MARKER);
          expect(text).not.toContain("agent-p2");
          expect(text).not.toContain("-repo");
          expect(text).not.toContain(projectFolderName(resolved(repo)));
          expect(text).not.toContain(home);
        }
      } finally {
        chmodSync(helper, 0o644);
      }
    });

    it("leaves the home folder exactly as it was", async () => {
      const { repo, home } = setup();
      const before = listing(home);
      const { io } = collect();
      await measure(["--run", "12", "--home", home], io, repo);
      expect(listing(home)).toEqual(before);
    });

    it("has no network module and no fetch call in its sources", () => {
      const root = new URL("../src/", import.meta.url).pathname;
      const files = [join(root, "commands/measure.ts")];
      for (const name of readdirSync(join(root, "measure"))) files.push(join(root, "measure", name));
      expect(files.length).toBeGreaterThanOrEqual(3);
      const modules = ["http", "https", "http2", "net", "tls", "dgram", "dns", "undici"];
      for (const file of files) {
        const text = readFileSync(file, "utf8");
        for (const name of modules) {
          expect(text).not.toMatch(new RegExp(`(from|import)\\s*\\(?\\s*["'](node:)?${name}(/[^"']*)?["']`));
          expect(text).not.toMatch(new RegExp(`require\\(\\s*["'](node:)?${name}["']`));
        }
        expect(text).not.toMatch(/\bfetch\s*\(/);
        expect(text).not.toMatch(/from\s+["'][^"']*\/plan\//);
        expect(text).not.toMatch(/import\s*\(\s*["'][^"']*\/plan\//);
        for (const word of ["planOfRun", "readPlan", ".state.plan"]) expect(text).not.toContain(word);
      }
    });
  });
});
