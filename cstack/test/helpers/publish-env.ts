import { execFileSync } from "node:child_process";
import { expect } from "vitest";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { publish } from "../../src/commands/publish.js";
import { readPage } from "../../src/page/read.js";
import { pageFolder, readStoredPage, storePage } from "../../src/page/store.js";
import { saveReport } from "../../src/report/reports.js";
import { RUN_FORMAT, cstackVersion, runFolder, runName, writeState, type RunState } from "../../src/run-state.js";
import { COPY_COMMIT_LINE } from "../../src/publish/section.js";
import { collect, git, makeRepo } from "./repo.js";

const FIXTURE = join(import.meta.dirname, "..", "fixtures", "pages", "ready.md");

// A run in the deliver phase: understand, check and build are closed, in times before the fake clock.
const CLOSED_PHASES: RunState["phases"] = {
  understand: { doneAt: "2026-11-19T09:00:00.000Z" },
  check: { doneAt: "2026-11-19T10:00:00.000Z" },
  build: { doneAt: "2026-11-19T11:00:00.000Z" },
};

export const REMOTE_URL = "https://github.com/o/r.git";
export const RUN_NAME = runName("#7");
export const BRANCH = "gambitl/units";

/** The action that every message of exit code 5 ends with, for the run of `makePublishEnv()`. */
export const TOOL_FAILED_ACTION = `Run \`cstack publish --run ${RUN_NAME}\` once more. If it fails again, tell the user what it printed.`;

/** Expects the action of exit code 5 once, and the old advice to check the repository nowhere. */
export function expectToolFailedAction(stderr: string): void {
  expect(stderr).toContain(TOOL_FAILED_ACTION);
  expect(stderr.split(TOOL_FAILED_ACTION)).toHaveLength(2);
  expect(stderr).not.toContain("Check the repository");
}

/** What a fake program answers. `stdout`, `stderr` and `code` are optional. */
export interface Answer {
  stdout?: string;
  stderr?: string;
  code?: number;
}

export interface Call {
  program: string;
  args: string[];
}

export interface PublishEnv {
  /** The fake home folder, inside the temporary base folder. */
  home: string;
  /** The working repository, on the feature branch. */
  repo: string;
  /** The bare repository that plays the remote. */
  bare: string;
  /** The answers the fake programs give. */
  scenario(answers: Record<string, Answer | Answer[]>): void;
  /** Every ref that the bare repository received after `main` was put there, as `<ref> <commit>`. */
  pushes(): string[];
  /** Every call to a fake program, in order. */
  calls(): Call[];
  /** The files that fake programs copied from `--body-file` and `--description-file`. */
  bodies(): string[];
  /** The arguments to pass to `publish`. */
  deps: { cwd: string; env: NodeJS.ProcessEnv; sleep: (ms: number) => Promise<void>; now: () => number };
  /** The fake clock, in milliseconds. */
  clock: { value: number };
  /** The test runner of the old-test cases: its `testCommands` for the settings, and the test files it ran. */
  runner: { commands: { all: string; file: string; report: "junit" }; log(): string[] };
}

// The runner reads three kinds of lines from the test file it gets: `case <name>: <path> holds <text>`, `flaky <name>`
// and `snapshot <name>: <path>` and `needs <name>: <path>`. The case of `needs` passes when the file at <path> exists, and fails with an error when it does not. The `snapshot` one compares the text of <path> with the line `<name> = <text>` of the snapshot
// file next to the test file. A missing line is written and passes when `CI` is empty, as vitest does, and fails otherwise.
const RUNNER = String.raw`const fs = require("node:fs");
const path = require("node:path");
const [file, report] = process.argv.slice(2);
fs.appendFileSync(path.join(__dirname, "runner.log"), file + "\n");
const cases = [];
for (const line of fs.readFileSync(file, "utf8").split("\n")) {
  let m;
  if ((m = /^case (.+?): (\S+) holds (.*)$/.exec(line))) {
    let ok = false;
    try { ok = fs.readFileSync(m[2], "utf8").includes(m[3]); } catch {}
    cases.push([m[1], ok]);
  } else if ((m = /^flaky (.+)$/.exec(line))) {
    const counter = path.join(__dirname, "flaky-" + Buffer.from(file + m[1]).toString("hex"));
    cases.push([m[1], fs.existsSync(counter)]);
    fs.writeFileSync(counter, "x");
  } else if ((m = /^needs (.+?): (\S+)$/.exec(line))) {
    cases.push([m[1], fs.existsSync(m[2]), "needs"]);
  } else if ((m = /^snapshot (.+?): (\S+)$/.exec(line))) {
    const want = fs.readFileSync(m[2], "utf8").replace(/\n$/, "");
    const snap = path.join(path.dirname(file), "__snapshots__", path.basename(file) + ".snap");
    let held = "";
    try { held = fs.readFileSync(snap, "utf8"); } catch {}
    const prefix = m[1] + " = ";
    const found = held.split("\n").find((l) => l.startsWith(prefix));
    if (found !== undefined) cases.push([m[1], found.slice(prefix.length) === want]);
    else if (process.env.CI) cases.push([m[1], false]);
    else {
      fs.mkdirSync(path.dirname(snap), { recursive: true });
      fs.appendFileSync(snap, prefix + want + "\n");
      cases.push([m[1], true]);
    }
  }
}
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const body = cases.map(([n, ok, kind]) => '<testcase name="' + esc(n) + '">' + (ok ? "" : kind === "needs" ? '<failure type="Error" message="Cannot find module"/>' : "<failure/>") + "</testcase>").join("");
fs.writeFileSync(report, "<testsuites><testsuite>" + body + "</testsuite></testsuites>");
process.exit(cases.some(([, ok]) => !ok) ? 1 : 0);
`;

const FAKE = `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const dir = __dirname;
const program = path.basename(process.argv[1]);
const args = process.argv.slice(2);
fs.appendFileSync(path.join(dir, "calls.log"), JSON.stringify({ program, args }) + "\\n");
for (const flag of ["--body-file", "--description-file"]) {
  const i = args.indexOf(flag);
  if (i >= 0 && args[i + 1]) {
    const n = fs.readdirSync(dir).filter((f) => f.startsWith("body-")).length;
    fs.copyFileSync(args[i + 1], path.join(dir, "body-" + n));
  }
}
let scenario = {};
try { scenario = JSON.parse(fs.readFileSync(path.join(dir, "scenario.json"), "utf8")); } catch {}
const line = program + " " + args.join(" ");
const key = Object.keys(scenario).filter((k) => line === k || line.startsWith(k + " ")).sort((a, b) => b.length - a.length)[0];
let answer = key === undefined ? undefined : scenario[key];
if (Array.isArray(answer)) {
  // A list answers the first call with its first item, and so on. The last item repeats.
  const same = fs.readFileSync(path.join(dir, "calls.log"), "utf8").split("\\n").filter(Boolean).map((l) => JSON.parse(l))
    .filter((c) => { const t = c.program + " " + c.args.join(" "); return t === key || t.startsWith(key + " "); }).length;
  answer = answer[Math.min(same, answer.length) - 1];
}
if (answer === undefined) {
  const sub = program + " " + args.slice(0, 2).join(" ");
  if (sub === "gh auth status") answer = { code: 0 };
  else if (sub === "gh pr list" || sub === "glab mr list") answer = { stdout: "[]" };
  else if (sub === "gh pr view") {
    const head = execFileSync("git", ["--git-dir=" + process.env.FAKE_BARE, "rev-parse", "refs/heads/" + process.env.FAKE_BRANCH], { encoding: "utf8" }).trim();
    answer = { stdout: JSON.stringify({ headRefOid: head }) };
  } else if (sub === "gh pr checks") answer = { stderr: "no checks reported on the '" + process.env.FAKE_BRANCH + "' branch\\n", code: 1 };
  else answer = { stderr: program + ": no answer in the scenario for: " + line + "\\n", code: 1 };
}
process.stdout.write(answer.stdout || "");
process.stderr.write(answer.stderr || "");
process.exit(answer.code || 0);
`;

/** Writes the fake `gh`, `glab` and `ssh` into a folder. They log their calls and answer from `scenario.json`. */
export function writeFakePrograms(folder: string): void {
  for (const name of ["gh", "glab", "ssh"]) {
    writeFileSync(join(folder, name), FAKE);
    chmodSync(join(folder, name), 0o755);
  }
}

/**
 * Options: `page` replaces the text of the stored page, with the home folder as second argument.
 * `state` changes the run state before it is written. `onMain` commits these files on main before the branch starts.
 */
export function makePublishEnv(
  options: { page?: (text: string, home: string) => string; state?: (state: RunState) => RunState; onMain?: Record<string, string> } = {},
): PublishEnv {
  const base = mkdtempSync(join(tmpdir(), "cstack-publish-"));
  const repo = makeRepo();
  const bare = join(base, "remote.git");
  const fakes = join(base, "fakes");
  const log = join(base, "pushes.log");
  mkdirSync(fakes);
  const home = join(base, "someone");
  mkdirSync(home);

  execFileSync("git", ["init", "--bare", "-b", "main", bare]);
  git(repo, "config", "user.name", "t");
  git(repo, "config", "user.email", "t@example.com");
  git(repo, "config", "commit.gpgsign", "false");
  for (const [file, text] of Object.entries(options.onMain ?? {})) {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), text);
    git(repo, "add", file);
  }
  if (options.onMain !== undefined) git(repo, "commit", "-m", "test: put files on main");
  git(repo, "remote", "add", "origin", REMOTE_URL);
  git(repo, "config", `url.${bare}.insteadOf`, REMOTE_URL);
  git(repo, "push", "origin", "main");
  git(repo, "fetch", "origin");
  // The hook is written after main arrived, so the log shows only the pushes of the test.
  const hook = join(bare, "hooks", "post-receive");
  writeFileSync(hook, `#!/bin/sh\nwhile read old new ref; do echo "$ref $new" >> "${log}"; done\n`);
  chmodSync(hook, 0o755);

  git(repo, "checkout", "-b", BRANCH);
  const state: RunState = { format: RUN_FORMAT, writtenBy: cstackVersion(), run: RUN_NAME, ticket: "#7", phases: CLOSED_PHASES, branch: BRANCH, targetBranch: "main" };
  writeState(repo, RUN_NAME, options.state ? options.state(state) : state);
  const fixture = readFileSync(FIXTURE, "utf8");
  const folder = pageFolder(runFolder(repo, RUN_NAME));
  mkdirSync(folder, { recursive: true });
  storePage(folder, options.page ? options.page(fixture, home) : fixture, []);
  saveReport({ root: repo, run: RUN_NAME }, { kind: "independent-review", text: "The review found nothing." });
  // The two commits carry no `Cstack-Unit` trailer, and their subjects match the pattern of the subject cases.
  for (const [file, subject] of [["src/a1.ts", "feat(cli): add a1"], ["docs/x.md", "docs: add x"]]) {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), `${Math.random()}\n`);
    git(repo, "add", file);
    git(repo, "commit", "-m", subject);
  }

  writeFakePrograms(fakes);
  const runner = join(base, "runner.cjs");
  writeFileSync(runner, RUNNER);
  const clock = { value: Date.parse("2026-11-19T12:00:00Z") };
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    HOME: home,
    PATH: `${fakes}:${process.env.PATH ?? ""}`,
    FAKE_BARE: bare,
    FAKE_BRANCH: BRANCH,
  };
  const lines = (file: string) => (existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean) : []);
  return {
    home,
    repo,
    bare,
    scenario: (answers) => writeFileSync(join(fakes, "scenario.json"), JSON.stringify(answers)),
    pushes: () => lines(log),
    calls: () => lines(join(fakes, "calls.log")).map((l) => JSON.parse(l) as Call),
    bodies: () =>
      readdirSync(fakes)
        .filter((f) => f.startsWith("body-"))
        .sort()
        .map((f) => readFileSync(join(fakes, f), "utf8")),
    deps: {
      cwd: repo,
      env,
      sleep: async (ms) => {
        clock.value += ms;
      },
      now: () => clock.value,
    },
    clock,
    runner: {
      commands: { all: "touch all-ran", file: `node ${runner} {file} {report}`, report: "junit" },
      log: () => lines(join(base, "runner.log")),
    },
  };
}

export async function run(env: PublishEnv, args: string[] = []) {
  const { out, io } = collect();
  const code = await publish(["--run", RUN_NAME, ...args], io, env.deps);
  return { code, out };
}

/**
 * Commits the copy of the page with `--checks-only`, as a first publish does before its push.
 * A test that needs the commit to push before the call, for example to name it in a fake answer, calls this first.
 * The next publish finds the copy unchanged and adds no commit.
 */
export async function commitPageCopy(env: PublishEnv): Promise<void> {
  const { code, out } = await run(env, ["--checks-only"]);
  expect(code, out.stderr).toBe(0);
}

/** The sentence that the section of the checks gets when the publish committed the copy of the page. */
export const COPY_NOTE = COPY_COMMIT_LINE;

export const NO_E2E_LINE = "This repository has no integration or end-to-end test, because `.cstack/settings.json` has no `testCommands.endToEnd`.";

/** The title and the body that the stored page gives to the pull request. */
export const storedPullRequest = (env: PublishEnv): { title: string; body: string } =>
  readPage(readStoredPage(runFolder(env.repo, RUN_NAME)) as string).pullRequest as { title: string; body: string };
