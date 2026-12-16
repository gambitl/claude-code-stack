import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { measure as measureCommand } from "../src/commands/measure.js";
import type { Io } from "../src/io.js";
import { projectFolderName } from "../src/measure/sessions.js";
import { RUN_FORMAT, writeState, type RunState } from "../src/run-state.js";

const FIXTURES = new URL("./fixtures/measure/worktrees/", import.meta.url).pathname;
const made: string[] = [];

function tmp(prefix: string): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

afterEach(() => {
  vi.unstubAllEnvs();
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function git(cwd: string, args: string[]): string {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    env: {
      PATH: process.env.PATH,
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.invalid",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.invalid",
    },
  });
}

function copyWithPaths(from: string, to: string, values: Record<string, string>): void {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from)) {
    const source = join(from, entry);
    const target = join(to, entry);
    if (statSync(source).isDirectory()) copyWithPaths(source, target, values);
    else {
      let text = readFileSync(source, "utf8");
      for (const [key, value] of Object.entries(values)) text = text.replaceAll(`{{${key}}}`, JSON.stringify(value).slice(1, -1));
      writeFileSync(target, text);
    }
  }
}

// A repository with three other worktrees, and a run state whose phases cover the fixture sessions.
// `branch` is the branch that the run state names.
function setup(branch?: string): { repo: string; home: string; child: string; other: string; sibling: string } {
  const repo = tmp("cstack-wt-repo-");
  const base = tmp("cstack-wt-more-");
  git(repo, ["init", "-q", "-b", "main"]);
  git(repo, ["commit", "-q", "--allow-empty", "-m", "start"]);
  const [child, other, sibling] = ["child", "other", "sibling"].map((name) => join(base, name)) as [string, string, string];
  git(repo, ["worktree", "add", "-q", "-b", "child", child]);
  git(repo, ["worktree", "add", "-q", "-b", "other", other]);
  git(repo, ["worktree", "add", "-q", "-b", "sibling", sibling]);
  const home = tmp("cstack-wt-home-");
  const paths = { REPO: repo, CHILD: child, OTHER: other, SIBLING: sibling };
  copyWithPaths(FIXTURES, home, paths);
  // Claude Code names each project folder after its resolved working folder.
  const projects = join(home, ".claude/projects");
  for (const [key, path] of Object.entries(paths)) renameSync(join(projects, `-${key.toLowerCase()}`), join(projects, projectFolderName(realpathSync(path))));
  const done = (time: string) => ({ startedAt: time, doneAt: time });
  const state: RunState = {
    format: RUN_FORMAT,
    writtenBy: "0.8.0",
    run: "12",
    ticket: "#12",
    phases: {
      understand: done("2026-03-01T10:00:00+00:00"),
      check: done("2026-03-01T10:00:00+00:00"),
      deliver: done("2026-03-01T12:00:00+00:00"),
    } as unknown as RunState["phases"],
    ...(branch === undefined ? {} : { branch }),
  };
  writeState(repo, "12", state);
  return { repo, home, child, other, sibling };
}

async function measure(repo: string, home: string) {
  const out = { stdout: "", stderr: "" };
  const io: Io = { stdout: (t) => void (out.stdout += t), stderr: (t) => void (out.stderr += t) };
  const code = await measureCommand(["--run", "12", "--home", home], io, repo);
  return { out, code };
}

describe("cstack measure with other worktrees", () => {
  it("counts the sessions of the worktree of the call, and never a session in another worktree of the repository", async () => {
    const { repo, home } = setup();
    const { out, code } = await measure(repo, home);
    expect(out.stderr).toBe("");
    expect(out.stdout).toContain("main sessions: 2\n");
    expect(out.stdout).toContain("input tokens: 11\n");
    expect(code).toBe(0);
  });

  it("counts the sessions of the worktree on the branch of the run state, when the call comes from another worktree", async () => {
    const { repo, home, child } = setup("child");
    const { out, code } = await measure(repo, home);
    expect(out.stderr).toBe("");
    expect(out.stdout).toContain("main sessions: 1\n");
    expect(out.stdout).toContain("input tokens: 100\n");
    expect(code).toBe(0);
    for (const path of [repo, home, child]) expect(out.stdout).not.toContain(path);
  });

  it("keeps the folder of the call when no worktree is on the branch of the run state", async () => {
    const { repo, home } = setup("no-such-branch");
    const { out } = await measure(repo, home);
    expect(out.stdout).toContain("main sessions: 2\n");
  });

  const WARNING =
    "cstack measure: Warning: the worktree on the branch of this run cannot be found, so the command counts the sessions of the folder where you called it.\n";

  it("warns once when no worktree is on the branch of the run state, and changes nothing else", async () => {
    const plain = setup();
    const base = await measure(plain.repo, plain.home);
    const { repo, home } = setup("no-such-branch");
    const { out, code } = await measure(repo, home);
    expect(out.stderr.split(WARNING).length).toBe(2);
    expect(out.stderr).toBe(WARNING + base.out.stderr);
    expect(out.stdout).toBe(base.out.stdout);
    expect(code).toBe(base.code);
  });

  it("warns when the folder of the worktree on the branch is gone", async () => {
    const plain = setup();
    const base = await measure(plain.repo, plain.home);
    const { repo, home, child } = setup("child");
    rmSync(child, { recursive: true, force: true });
    const { out, code } = await measure(repo, home);
    expect(out.stderr).toBe(WARNING + base.out.stderr);
    expect(out.stdout).toBe(base.out.stdout);
    expect(code).toBe(base.code);
  });

  it("prints no warning when the run state has no branch or an empty branch", async () => {
    const none = setup();
    expect((await measure(none.repo, none.home)).out.stderr).toBe("");
    const empty = setup("");
    expect((await measure(empty.repo, empty.home)).out.stderr).toBe("");
  });

  it("prints no warning when the worktree on the branch is the worktree of the call", async () => {
    const plain = setup();
    const base = await measure(plain.repo, plain.home);
    const { repo, home } = setup("main");
    const { out } = await measure(repo, home);
    expect(out.stderr).toBe("");
    expect(out.stdout).toBe(base.out.stdout);
  });

  it("holds no path, branch name or run name in the warning", async () => {
    const { repo, home, child } = setup("no-such-branch");
    const { out } = await measure(repo, home);
    for (const text of [repo, home, child, tmpdir(), "no-such-branch", "child", "12"]) expect(out.stderr).not.toContain(text);
  });

  it("adds nothing for a worktree nested inside the repository", async () => {
    const { repo, home } = setup();
    const nested = join(repo, "nested-worktree");
    git(repo, ["worktree", "add", "-q", "-b", "nested", nested]);
    const folder = join(home, ".claude/projects", projectFolderName(realpathSync(nested)));
    mkdirSync(folder, { recursive: true });
    const line = (extra: object) => JSON.stringify({ cwd: nested, timestamp: "2026-03-01T10:30:00.000Z", ...extra });
    writeFileSync(
      join(folder, "nested.jsonl"),
      [
        line({ type: "user", message: { role: "user", content: "Synthetic question." } }),
        line({
          type: "assistant",
          message: { id: "msg_nested", model: "claude-opus-5-5", usage: { input_tokens: 100000, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 1 }, content: [{ type: "text", text: "Synthetic answer." }] },
        }),
      ].join("\n") + "\n",
    );
    const { out, code } = await measure(repo, home);
    expect(out.stdout).toContain("main sessions: 2\n");
    expect(out.stdout).toContain("input tokens: 11\n");
    expect(code).toBe(0);
  });

  it("prints no path, and counts the executor session once", async () => {
    const { repo, home, child } = setup();
    const { out } = await measure(repo, home);
    expect(out.stdout.match(/main sessions: \d+/g)).toHaveLength(1);
    for (const path of [repo, home, child, tmpdir()]) {
      expect(out.stdout).not.toContain(path);
      expect(out.stderr).not.toContain(path);
    }
  });

  it("exits with 1 and a fixed sentence without a path when git cannot list the worktrees", async () => {
    const { repo, home } = setup();
    const bin = tmp("cstack-wt-bin-");
    const real = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
    const stub = join(bin, "git");
    writeFileSync(stub, `#!/bin/sh\ncase " $* " in *" worktree list "*) echo "fatal: ${repo}" >&2; exit 128;; esac\nexec "${real}" "$@"\n`, { mode: 0o755 });
    const saved = process.env.PATH;
    process.env.PATH = `${bin}:${saved}`;
    try {
      const { out, code } = await measure(repo, home);
      expect(code).toBe(1);
      expect(out.stdout).toBe("");
      expect(out.stderr).toBe("cstack measure: git cannot list the worktrees of the repository.\n");
      for (const path of [repo, home, bin]) expect(out.stderr).not.toContain(path);
    } finally {
      process.env.PATH = saved;
    }
  });
});

describe("parseWorktreeList", () => {
  it("parseWorktreeList reads the path, the branch and the bare mark of each block", async () => {
    const { parseWorktreeList } = await import("../src/measure/moments.js");
    const text = "worktree /a\nHEAD x\nbranch refs/heads/main\n\nworktree /b\nbare\n\nworktree /c\ndetached\nprunable gone\n";
    expect(parseWorktreeList(text)).toEqual([
      { path: "/a", branch: "main", bare: false },
      { path: "/b", branch: "", bare: true },
      { path: "/c", branch: "", bare: false },
    ]);
  });
});
