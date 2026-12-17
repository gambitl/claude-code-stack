import { spawn, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const hooksFile = new URL("../skills/resolve-issue/hooks/hooks.json", import.meta.url).pathname;

function which(name: string): string {
  const r = spawnSync("/bin/sh", ["-c", `command -v ${name}`], { encoding: "utf8" });
  return r.stdout.trim();
}

function load(): { matcher: string; hooks: Array<Record<string, unknown>> } {
  const json = JSON.parse(readFileSync(hooksFile, "utf8"));
  return json.hooks.PreToolUse[0];
}

describe("the hook of the plugin", () => {
  let root: string;
  let bin: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "cstack-hooks-json-"));
    bin = join(root, "bin");
    mkdirSync(bin);
    for (const tool of ["git", "cat"]) symlinkSync(which(tool), join(bin, tool));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  function fakeCstack(body: string) {
    const path = join(bin, "cstack");
    writeFileSync(path, `#!/bin/sh\n${body}\n`);
    chmodSync(path, 0o755);
  }

  function command(): string {
    return load().hooks[0].command as string;
  }

  function run(cwd: string, input = "{}") {
    return new Promise<{ code: number | null; out: string; pipeErrors: number }>((resolve) => {
      const child = spawn("/bin/sh", ["-c", command()], { cwd, env: { PATH: bin, HOME: root } });
      let out = "";
      let pipeErrors = 0;
      child.stdin.on("error", () => pipeErrors++);
      child.stdout.on("data", (d) => (out += d));
      child.on("close", (code) => resolve({ code, out, pipeErrors }));
      child.stdin.end(input);
    });
  }

  function repo(withRunFile: boolean): string {
    const dir = join(root, "repo");
    mkdirSync(dir);
    const git = (...args: string[]) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    git("init", "-q");
    git("-c", "user.name=u", "-c", "user.email=u@example.com", "commit", "-q", "--allow-empty", "-m", "x");
    if (withRunFile) {
      const wt = join(root, "wt");
      git("worktree", "add", "-q", wt, "-b", "run");
      const gitDir = resolve(wt, spawnSync("git", ["rev-parse", "--git-dir"], { cwd: wt, encoding: "utf8" }).stdout.trim());
      mkdirSync(join(gitDir, "cstack"), { recursive: true });
      writeFileSync(join(gitDir, "cstack", "current-run"), "x\n");
      return wt;
    }
    return dir;
  }

  it("declares one PreToolUse command hook on Bash, Edit, Write and the launch of a sub-agent with onFailure block and a timeout of 30 seconds", () => {
    const json = JSON.parse(readFileSync(hooksFile, "utf8"));
    expect(json.hooks.PreToolUse).toHaveLength(1);
    const entry = json.hooks.PreToolUse[0];
    expect(entry.matcher).toBe("Bash|Edit|Write|Agent");
    expect(entry.hooks).toHaveLength(1);
    expect(entry.hooks[0]).toMatchObject({ type: "command", timeout: 30, onFailure: "block" });
  });

  it("exits with 0 outside a git repository without starting cstack", async () => {
    fakeCstack('echo STARTED; exit 1');
    const dir = join(root, "plain");
    mkdirSync(dir);
    const r = await run(dir);
    expect(existsSync(hooksFile)).toBe(true);
    expect(r.code).toBe(0);
    expect(r.out).toBe("");
  });

  it("exits with 0 in a repository without a run file without starting cstack", async () => {
    fakeCstack('echo STARTED; exit 1');
    const dir = repo(false);
    const r = await run(dir);
    expect(command()).toContain("cstack");
    expect(r.code).toBe(0);
    expect(r.out).toBe("");
  });

  it("starts cstack in a worktree with a run file and passes its output and exit code through", async () => {
    fakeCstack('cat >/dev/null; echo "ARGS:$*"; exit 3');
    const r = await run(repo(true));
    expect(r.out).toBe("ARGS:hook pre-tool-use\n");
    expect(r.code).toBe(3);
  });

  it("answers ask when cstack is missing from the PATH during a run", async () => {
    const r = await run(repo(true));
    expect(r.code).toBe(0);
    const answer = JSON.parse(r.out);
    expect(answer.hookSpecificOutput.hookEventName).toBe("PreToolUse");
    expect(answer.hookSpecificOutput.permissionDecision).toBe("ask");
    expect(answer.hookSpecificOutput.permissionDecisionReason).toBe(
      "The guard of this cstack run cannot start, because cstack is not on the PATH of Claude Code. Start Claude Code from a terminal where cstack works, or look at the problem before you answer.",
    );
  });

  it("reads an input of 1 MB outside a run without breaking the pipe", async () => {
    fakeCstack('echo STARTED; exit 1');
    const r = await run(repo(false), "x".repeat(1024 * 1024));
    expect(r.code).toBe(0);
    expect(r.out).toBe("");
    expect(r.pipeErrors).toBe(0);
  });
});
