import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { run as cli } from "../src/cli.js";
import { pageHtml } from "../src/commands/page-html.js";
import { pageSave } from "../src/commands/page-save.js";
import { readPlan } from "../src/plan/read.js";
import { createRun, runFolder } from "../src/run-state.js";

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8" }).trim();

const PLAN = "docs/plans/x.md";

function setup() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "cstack-page-html-")));
  const repo = join(base, "repo");
  mkdirSync(join(repo, "docs", "plans"), { recursive: true });
  git(repo, "init", "-b", "main");
  writeFileSync(join(repo, PLAN), "# plan\n");
  git(repo, "add", ".");
  git(repo, "commit", "-m", "chore: start");
  const plan = readPlan(readFileSync(new URL("./fixtures/plans/approved.md", import.meta.url), "utf8"));
  createRun(repo, "12", "#12", PLAN, plan);
  const draft = join(base, "draft");
  mkdirSync(draft);
  const folder = runFolder(repo, "12");
  return { base, repo, draft, folder };
}

const PAGE = (...visuals: string[]) =>
  ["# Page", ...visuals.map((v) => `![A picture](${v})`), "", "## Sourced facts", "none", "", "## Decisions taken alone", "- Keep it small.", "", "## Pull request", "not yet", ""].join("\n");

async function store(repo: string, draft: string, visuals: Record<string, string> = {}) {
  for (const [name, content] of Object.entries(visuals)) writeFileSync(join(draft, name), content);
  writeFileSync(join(draft, "page.md"), PAGE(...Object.keys(visuals)));
  const code = await pageSave([join(draft, "page.md"), "--run", "12"], { stdout: () => {}, stderr: () => {} } as never, repo, 50);
  expect(code).toBe(0);
}

async function html(cwd: string, args: string[]) {
  let out = "";
  let err = "";
  const code = await pageHtml(args, { stdout: (t: string) => (out += t), stderr: (t: string) => (err += t) } as never, cwd);
  return { code, out, err };
}

describe("cstack page html", () => {
  it("writes page.html in the run folder, prints its path, and replaces it on a second run", async () => {
    const { repo, draft, folder } = setup();
    await store(repo, draft);
    const first = await html(repo, ["--run", "12"]);
    expect(first.code).toBe(0);
    expect(first.out).toBe(`${join(folder, "page.html")}\n`);
    expect(readFileSync(join(folder, "page.html"), "utf8").startsWith("<!DOCTYPE html>")).toBe(true);
    writeFileSync(join(folder, "page.html"), "old");
    expect((await html(repo, ["--run", "12"])).code).toBe(0);
    expect(readFileSync(join(folder, "page.html"), "utf8").startsWith("<!DOCTYPE html>")).toBe(true);
  });

  it("exits with 1 and names cstack page save when no page is stored", async () => {
    const { repo, folder } = setup();
    const result = await html(repo, ["--run", "12"]);
    expect(result.code).toBe(1);
    expect(result.err).toContain("cstack page html: no page is stored for the run 12 yet. Store one with cstack page save <file>.");
    expect(existsSync(join(folder, "page.html"))).toBe(false);
  });

  it("exits with 2 and prints the usage line for an unknown option or a positional argument, outside a git repository", async () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "cstack-nogit-")));
    for (const args of [["--nope"], ["a.md"]]) {
      const result = await html(dir, args);
      expect(result.code).toBe(2);
      expect(result.err).toContain("Usage: cstack page html [--run <name>]");
    }
    let err = "";
    expect(await cli(["page", "html", "--nope"], { stdout: () => {}, stderr: (t: string) => (err += t) } as never)).toBe(2);
    expect(err).toContain("Usage: cstack page html [--run <name>]");
  });

  it("exits with 3 for a run state of the format cstack-run/1, and writes no page.html", async () => {
    const { repo, draft, folder } = setup();
    await store(repo, draft);
    const statePath = join(folder, "state.json");
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    writeFileSync(statePath, JSON.stringify({ ...state, format: "cstack-run/1" }));
    const result = await html(repo, ["--run", "12"]);
    expect(result.code).toBe(3);
    expect(existsSync(join(folder, "page.html"))).toBe(false);
  });

  it("exits with 3 for a run that does not exist", async () => {
    const { repo } = setup();
    expect((await html(repo, ["--run", "nope"])).code).toBe(3);
  });

  it("exits with 3 for a publish.json that is not JSON", async () => {
    const { repo, draft, folder } = setup();
    await store(repo, draft);
    writeFileSync(join(folder, "publish.json"), "not json");
    const result = await html(repo, ["--run", "12"]);
    expect(result.code).toBe(3);
    expect(existsSync(join(folder, "page.html"))).toBe(false);
  });

  it("shows a visual that became a symbolic link as missing, and never reads its target", async () => {
    const { repo, base, draft, folder } = setup();
    await store(repo, draft, { "chart.svg": "<svg/>" });
    const outside = join(base, "secret.svg");
    writeFileSync(outside, "<svg>TOP-SECRET-TEXT</svg>");
    const stored = join(folder, "page", "chart.svg");
    rmSync(stored);
    symlinkSync(outside, stored);
    expect((await html(repo, ["--run", "12"])).code).toBe(0);
    const file = readFileSync(join(folder, "page.html"), "utf8");
    expect(file).not.toContain("TOP-SECRET-TEXT");
    expect(file).not.toContain(Buffer.from("<svg>TOP-SECRET-TEXT</svg>").toString("base64"));
    expect(file).not.toContain("<img");
  });

  it("shows the image, the frame, the banner and the pull request link", async () => {
    const { repo, draft, folder } = setup();
    await store(repo, draft, { "chart.svg": "<svg/>", "sketch.html": "<p>hello</p>" });
    const statePath = join(folder, "state.json");
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    state.stops = [{ number: 1, time: "2026-12-16T10:00:00+01:00", topic: "architecture", question: "Which way?" }];
    writeFileSync(statePath, JSON.stringify(state));
    writeFileSync(join(folder, "publish.json"), JSON.stringify({ pullRequest: "https://example.com/pull/1" }));
    expect((await html(repo, ["--run", "12"])).code).toBe(0);
    const file = readFileSync(join(folder, "page.html"), "utf8");
    expect(file).toContain("<img");
    expect(file).toContain("<iframe");
    expect(file).toContain("A decision waits for your answer.");
    expect(file).toContain("Which way?");
    expect(file).toContain('<a href="https://example.com/pull/1">');
  });
});
