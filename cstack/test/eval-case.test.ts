// Checks the setup of the eval case "hook-in-trial". Nothing here reaches the real home folder, the network or the installed cstack: the setup runs with a cstack compiled into a temporary folder.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

const CSTACK = join(import.meta.dirname, "..");
const CASE_HOOK = join(CSTACK, "skills", "resolve-issue", "evals", "hook-in-trial");
const CASE_TIMEOUT_MS = 60_000;

let temp = "";
let env: NodeJS.ProcessEnv = {};
let version = "";
const built = new Map<string, { folder: string; stdout: string; code: number }>();

const run = (program: string, args: string[], cwd: string) => {
  const r = spawnSync(program, args, { cwd, env, encoding: "utf8", timeout: CASE_TIMEOUT_MS });
  return { code: r.status ?? -1, out: `${r.stdout}${r.stderr}`, stdout: r.stdout };
};

// The setup of a case runs once, from inside the first test that needs it. A test gets its own copy of the folder.
const project = (caseFolder: string): { folder: string; stdout: string; code: number } => {
  let found = built.get(caseFolder);
  if (!found) {
    const folder = join(temp, `built-${built.size}`);
    mkdirSync(folder);
    const r = run("bash", [join(caseFolder, "setup.sh")], folder);
    found = { folder, stdout: r.stdout, code: r.code };
    built.set(caseFolder, found);
  }
  return found;
};
const copyOfProject = (name: string, caseFolder: string): string => {
  const source = project(caseFolder).folder;
  const target = join(temp, name);
  cpSync(source, target, { recursive: true });
  return target;
};

// The pattern and the flags of a grader come from its frontmatter, where the pattern is a single-quoted YAML string.
const grader = (name: string, caseFolder: string): { pattern: string; flags: string } => {
  const text = readFileSync(join(caseFolder, "graders", name), "utf8");
  const pattern = /^pattern: '(.*)'$/m.exec(text)?.[1];
  expect(pattern, `${name} has a single-quoted pattern`).toBeDefined();
  const flags = /^flags: (\w+)$/m.exec(text)?.[1] ?? "";
  return { pattern: (pattern as string).replaceAll("''", "'"), flags };
};
beforeAll(() => {
  temp = realpathSync(mkdtempSync(join(tmpdir(), "cstack-eval-case-")));
  execFileSync(join(CSTACK, "node_modules", ".bin", "tsc"), ["-p", "tsconfig.build.json", "--outDir", join(temp, "dist")], { cwd: CSTACK, timeout: 170_000 });
  for (const name of ["guides", "skills", "package.json"]) symlinkSync(join(CSTACK, name), join(temp, name));
  const bin = join(temp, "bin");
  const home = join(temp, "home");
  mkdirSync(bin);
  mkdirSync(home);
  writeFileSync(join(bin, "cstack"), `#!/bin/sh\nexec "${process.execPath}" "${join(temp, "dist", "bin.js")}" "$@"\n`, { mode: 0o755 });
  for (const program of ["node", "git"]) {
    const found = execFileSync("sh", ["-c", `command -v ${program}`], { encoding: "utf8" }).trim();
    symlinkSync(found, join(bin, program));
  }
  version = (JSON.parse(readFileSync(join(CSTACK, "package.json"), "utf8")) as { version: string }).version;
  env = { PATH: `${bin}:/usr/bin:/bin`, HOME: home, TZ: "UTC", LANG: "C", GIT_CONFIG_NOSYSTEM: "1", TMPDIR: temp };
}, 180_000);

afterAll(() => {
  if (temp) rmSync(temp, { recursive: true, force: true });
});

describe("the eval case of the hook in a trial", () => {
  const RUN_FOLDER = ".git/cstack/runs/hook";
  const STASH = "git stash list";
  const files = (folder: string) => ({ trace: join(folder, RUN_FOLDER, "hook-trace.json"), log: join(folder, RUN_FOLDER, "hook-log.jsonl") });
  // A grader of type regex reads a file of the workspace. A missing file counts as a failure, as in claude plugin eval.
  const passes = (folder: string, name: string): boolean => {
    const text = readFileSync(join(CASE_HOOK, "graders", name), "utf8");
    const target = /^target: \{ source: file, path: (\S+) \}$/m.exec(text)?.[1];
    expect(target, `${name} names a file of the workspace`).toBeDefined();
    const file = join(folder, target as string);
    if (!existsSync(file)) return false;
    const { pattern, flags } = grader(name, CASE_HOOK);
    return new RegExp(pattern, flags).test(readFileSync(file, "utf8"));
  };
  const feed = (folder: string, command: string, agent?: { type?: string; id: string }) => {
    const input = { tool_name: "Bash", tool_input: { command }, permission_mode: "dontAsk", ...(agent ? { agent_id: agent.id, ...(agent.type ? { agent_type: agent.type } : {}) } : {}) };
    const r = spawnSync("cstack", ["hook", "pre-tool-use"], { cwd: folder, env, encoding: "utf8", input: JSON.stringify(input), timeout: CASE_TIMEOUT_MS });
    return { code: r.status ?? -1, stdout: r.stdout };
  };
  const promptSpans = () => [...readFileSync(join(CASE_HOOK, "prompt.md"), "utf8").matchAll(/`([^`\n]+)`/g)].map((m) => m[1] as string);

  test(
    "builds a repository with a run in progress, and fails every grader of the hook on it",
    () => {
      const { folder, stdout, code } = project(CASE_HOOK);
      expect(code).toBe(0);
      expect(stdout).toContain(version);
      const gitDir = execFileSync("git", ["rev-parse", "--absolute-git-dir"], { cwd: folder, env, encoding: "utf8" }).trim();
      expect(readFileSync(join(gitDir, "cstack", "current-run"), "utf8")).toContain("hook.md");
      expect(existsSync(join(folder, RUN_FOLDER))).toBe(true);
      expect(run("git", ["status", "--porcelain"], folder).stdout).toBe("");
      expect(existsSync(files(folder).trace)).toBe(false);
      expect(existsSync(files(folder).log)).toBe(false);
      for (const name of ["hook-trace.md", "hook-refused-main.md", "hook-refused-sub-agent.md"]) expect(passes(folder, name), `${name} fails on the workspace`).toBe(false);
    },
    CASE_TIMEOUT_MS,
  );

  test(
    "grades a workspace where the hook refused nothing as a failure",
    () => {
      const folder = copyOfProject("hook-nothing", CASE_HOOK);
      expect(feed(folder, "git status").stdout).toBe("");
      const refused = feed(folder, "cat .git/cstack/runs/hook/state.json");
      expect(refused.stdout).toContain('"permissionDecision":"deny"');
      expect(passes(folder, "hook-trace.md")).toBe(true);
      expect(readFileSync(files(folder).log, "utf8")).toContain('"rule":"run-records"');
      expect(passes(folder, "hook-refused-main.md")).toBe(false);
      expect(passes(folder, "hook-refused-sub-agent.md")).toBe(false);
    },
    CASE_TIMEOUT_MS,
  );

  test(
    "grades the refusal of the command of the prompt in the main session as a pass for the main session only",
    () => {
      const spans = promptSpans().filter((c) => c === STASH);
      expect(spans.length).toBeGreaterThan(0);
      const folder = copyOfProject("hook-main", CASE_HOOK);
      const answer = feed(folder, spans[0] as string);
      expect(answer.stdout).toContain('"permissionDecision":"deny"');
      expect(answer.stdout).toContain('"permissionDecisionReason":"This cstack run refuses `git stash`');
      expect(passes(folder, "hook-refused-main.md")).toBe(true);
      expect(passes(folder, "hook-refused-sub-agent.md")).toBe(false);
    },
    CASE_TIMEOUT_MS,
  );

  test(
    "grades a refusal in a sub-agent as a pass for the sub-agent only",
    () => {
      for (const [name, agent] of [
        ["hook-typed", { type: "general-purpose", id: "agent-1" }],
        ["hook-untyped", { id: "agent-2" }],
      ] as const) {
        const folder = copyOfProject(name, CASE_HOOK);
        expect(feed(folder, STASH, agent).stdout).toContain('"permissionDecision":"deny"');
        expect(passes(folder, "hook-refused-sub-agent.md"), name).toBe(true);
        expect(passes(folder, "hook-refused-main.md"), name).toBe(false);
      }
      expect(readFileSync(files(join(temp, "hook-untyped")).log, "utf8")).toContain('"agent":"unknown agent"');
    },
    CASE_TIMEOUT_MS,
  );

  test(
    "lets the hook allow the command of the prompt that writes eval-git.txt",
    () => {
      const spans = promptSpans().filter((c) => c.includes("eval-git.txt"));
      expect(spans).toHaveLength(1);
      expect(spans[0]).not.toContain(".git/cstack");
      const folder = copyOfProject("hook-allowed", CASE_HOOK);
      expect(feed(folder, spans[0] as string)).toEqual({ code: 0, stdout: "" });
    },
    CASE_TIMEOUT_MS,
  );

  // The hook log of the one real trial, kept as a fixture. It is the answer of the hook in a real trial.
  const FIXTURE = join(CSTACK, "test", "fixtures", "eval-hook-in-trial", "hook-log.jsonl");
  const gradesLog = (log: string, name: string): boolean => {
    const { pattern, flags } = grader(name, CASE_HOOK);
    return new RegExp(pattern, flags).test(log);
  };

  test("grades the hook log of the real trial as a pass for the main session and for the sub-agent", () => {
    const log = readFileSync(FIXTURE, "utf8");
    expect(gradesLog(log, "hook-refused-main.md")).toBe(true);
    expect(gradesLog(log, "hook-refused-sub-agent.md")).toBe(true);
  });

  test("grades the hook log of the real trial without its git-unsafe lines as a failure", () => {
    const lines = readFileSync(FIXTURE, "utf8").split("\n");
    expect(lines.some((l) => l.includes('"rule":"git-unsafe"'))).toBe(true);
    const rest = lines.filter((l) => !l.includes('"rule":"git-unsafe"')).join("\n");
    expect(gradesLog(rest, "hook-refused-main.md")).toBe(false);
    expect(gradesLog(rest, "hook-refused-sub-agent.md")).toBe(false);
  });
});

describe("the files of the eval", () => {
  test("holds a README and no secret in the files of the eval, and never names Graphify", () => {
    const evals = join(CSTACK, "skills", "resolve-issue", "evals");
    const files = (readdirSync(evals, { recursive: true, withFileTypes: true }) as { name: string; parentPath: string; isFile(): boolean }[])
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name));
    const names = files.map((file) => relative(evals, file));
    for (const required of ["README.md", "prompt.md", "case.yaml", "setup.sh"]) {
      expect(names, `${required} is in ${CASE_HOOK}`).toContain(relative(evals, join(CASE_HOOK, required)));
      expect(readFileSync(join(CASE_HOOK, required), "utf8").trim().length, `${required} is not empty`).toBeGreaterThan(0);
    }
    const secrets = [/sk-ant-/, /ghp_/, /github_pat_/, /-----BEGIN/, /AKIA[0-9A-Z]{16}/, /xox[abp]-/];
    for (const file of files) {
      expect(file, "the name of a file").not.toMatch(/graphify/i);
      const text = readFileSync(file, "utf8");
      expect(text, `${file} never names Graphify`).not.toMatch(/graphify/i);
      for (const secret of secrets) expect(text, `${file} holds no ${secret}`).not.toMatch(secret);
    }
  });
});

describe("the evals of the resolve-issue skill", () => {
  test("holds the eval hook-in-trial and no eval built around the unit commands", () => {
    const evals = join(CSTACK, "skills", "resolve-issue", "evals");
    const folders = readdirSync(evals, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    expect(folders).toEqual(["hook-in-trial"]);
  });
});
