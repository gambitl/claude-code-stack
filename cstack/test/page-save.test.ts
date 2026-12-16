import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pageSave } from "../src/commands/page-save.js";
import { run as cli } from "../src/cli.js";
import { readPlan } from "../src/plan/read.js";
import { createRun, runFolder } from "../src/run-state.js";

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8" }).trim();

const PLAN = "docs/plans/x.md";

function setup() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "cstack-page-save-")));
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
  const folder = join(runFolder(repo, "12"), "page");
  return { base, repo, draft, folder };
}

function page(...visuals: string[]): string {
  return [
    "# Page",
    ...visuals.map((v) => `![A picture](${v})`),
    "",
    "## Sourced facts",
    "none",
    "",
    "## Decisions taken alone",
    "- Keep it small.",
    "",
    "## Pull request",
    "not yet",
    "",
  ].join("\n");
}

async function save(cwd: string, args: string[], wait = 50) {
  let out = "";
  let err = "";
  const code = await pageSave(args, { stdout: (t: string) => (out += t), stderr: (t: string) => (err += t) } as never, cwd, wait);
  return { code, out, err };
}

describe("cstack page save", () => {
  it("stores the page with its visuals and lists them, then removes a visual that the page no longer names", async () => {
    const { repo, draft, folder } = setup();
    writeFileSync(join(draft, "chart.svg"), "<svg/>");
    writeFileSync(join(draft, "sketch.html"), "<p>x</p>");
    writeFileSync(join(draft, "page.md"), page("chart.svg", "sketch.html"));
    const first = await save(repo, [join(draft, "page.md"), "--run", "12"]);
    expect(first.code).toBe(0);
    expect(first.out).toContain("- chart.svg\n- sketch.html\n- page.md\n");
    expect(readdirSync(folder).sort()).toEqual(["chart.svg", "page.md", "sketch.html"]);
    writeFileSync(join(draft, "page.md"), page("sketch.html"));
    const second = await save(repo, [join(draft, "page.md"), "--run", "12"]);
    expect(second.code).toBe(0);
    expect(second.out).toContain("removed chart.svg, which the page no longer names.");
    expect(existsSync(join(folder, "chart.svg"))).toBe(false);
    expect(existsSync(join(folder, "sketch.html"))).toBe(true);
  });

  it("keeps a visual whose name differs only by case and stores the new content", async () => {
    const { repo, draft, folder } = setup();
    writeFileSync(join(draft, "Chart.svg"), "old");
    writeFileSync(join(draft, "page.md"), page("Chart.svg"));
    expect((await save(repo, [join(draft, "page.md"), "--run", "12"])).code).toBe(0);
    writeFileSync(join(draft, "chart.svg"), "new content");
    writeFileSync(join(draft, "page.md"), page("chart.svg"));
    const second = await save(repo, [join(draft, "page.md"), "--run", "12"]);
    expect(second.code).toBe(0);
    expect(readFileSync(join(folder, "chart.svg"), "utf8")).toBe("new content");
  });

  it("refuses a missing visual and leaves the page folder as it was", async () => {
    const { repo, draft, folder } = setup();
    writeFileSync(join(draft, "page.md"), page("chart.svg"));
    const result = await save(repo, [join(draft, "page.md"), "--run", "12"]);
    expect(result.code).toBe(1);
    expect(result.err).toContain("cstack page save: cstack refuses the page, so it stored nothing.");
    expect(result.err).toContain("line 2: The visual `chart.svg` does not exist next to the page.");
    expect(existsSync(folder)).toBe(false);
  });

  it("refuses a visual that is a symbolic link", async () => {
    const { repo, draft, folder, base } = setup();
    writeFileSync(join(base, "target.svg"), "<svg/>");
    symlinkSync(join(base, "target.svg"), join(draft, "chart.svg"));
    writeFileSync(join(draft, "page.md"), page("chart.svg"));
    const result = await save(repo, [join(draft, "page.md"), "--run", "12"]);
    expect(result.code).toBe(1);
    expect(result.err).toContain("The visual `chart.svg` is not a regular file. A symbolic link or a folder is refused.");
    expect(existsSync(folder)).toBe(false);
  });

  it("refuses a badly written page, lists each problem with its line and place, and writes no file", async () => {
    const { repo, draft, folder } = setup();
    writeFileSync(join(draft, "page.md"), page().replace("none", "- A fact with no source."));
    const result = await save(repo, [join(draft, "page.md"), "--run", "12"]);
    expect(result.code).toBe(1);
    expect(result.err).toMatch(/line 4, ## Sourced facts: /);
    expect(existsSync(folder)).toBe(false);
  });

  it("refuses a visual name that leaves the page folder, and writes nothing anywhere", async () => {
    const { repo, draft, folder } = setup();
    const hooks = join(repo, ".git", "hooks");
    mkdirSync(hooks, { recursive: true });
    const before = readdirSync(hooks).sort();
    for (const name of ["../../../../hooks/pre-commit.html", "sub/chart.svg", ".hidden.svg"]) {
      writeFileSync(join(draft, "page.md"), page(name));
      const result = await save(repo, [join(draft, "page.md"), "--run", "12"]);
      expect(result.code).toBe(1);
      expect(result.err).toContain("is not a plain file name");
    }
    expect(readdirSync(hooks).sort()).toEqual(before);
    expect(existsSync(folder)).toBe(false);
  });

  it("gives exit code 3 for a run that does not exist", async () => {
    const { repo, draft } = setup();
    writeFileSync(join(draft, "page.md"), page());
    expect((await save(repo, [join(draft, "page.md"), "--run", "99"])).code).toBe(3);
  });

  it("gives exit code 3 for a run of cstack-run/1 and changes none of its files", async () => {
    const { repo, draft } = setup();
    const state = join(runFolder(repo, "12"), "state.json");
    const old = JSON.stringify({ format: "cstack-run/1", plan: PLAN, phases: {} });
    writeFileSync(state, old);
    writeFileSync(join(draft, "page.md"), page());
    const result = await save(repo, [join(draft, "page.md"), "--run", "12"]);
    expect(result.code).toBe(3);
    expect(readFileSync(state, "utf8")).toBe(old);
    expect(readdirSync(runFolder(repo, "12")).sort()).toEqual(["state.json"]);
  });

  it("gives exit code 2 with the usage line for an unknown option, a missing file and two files, outside a git repository", async () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "cstack-nogit-")));
    for (const args of [["--nope"], [], ["a.md", "b.md"]]) {
      const result = await save(dir, args);
      expect(result.code).toBe(2);
      expect(result.err).toContain("Usage: cstack page save <file> [--run <name>]");
    }
    let err = "";
    expect(await cli(["page", "save", "--nope"], { stdout: () => {}, stderr: (t: string) => (err += t) } as never)).toBe(2);
    expect(err).toContain("Usage: cstack page save <file> [--run <name>]");
  });

  it("gives exit code 1 for a page file that cannot be read", async () => {
    const { repo, draft } = setup();
    const result = await save(repo, [join(draft, "missing.md"), "--run", "12"]);
    expect(result.code).toBe(1);
    expect(result.err).toContain(`cstack cannot read the page file ${join(draft, "missing.md")}.`);
  });

  it("refuses a page folder that is a symbolic link, and writes nothing through it", async () => {
    const { repo, draft, folder, base } = setup();
    const elsewhere = join(base, "elsewhere");
    mkdirSync(elsewhere);
    symlinkSync(elsewhere, folder);
    writeFileSync(join(draft, "page.md"), page());
    const result = await save(repo, [join(draft, "page.md"), "--run", "12"]);
    expect(result.code).toBe(1);
    expect(result.err).toContain("is a symbolic link or a file, not a folder, so cstack stored nothing.");
    expect(readdirSync(elsewhere)).toEqual([]);
  });

  it("refuses when a live process holds the lock, and names that process", async () => {
    const { repo, draft, folder } = setup();
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, ".save.lock"), JSON.stringify({ unit: 0, pid: process.pid, time: new Date().toISOString() }));
    writeFileSync(join(draft, "page.md"), page());
    const result = await save(repo, [join(draft, "page.md"), "--run", "12"], 20);
    expect(result.code).toBe(1);
    expect(result.err).toContain(`another cstack page save of this run is running, in process ${process.pid}.`);
    expect(existsSync(join(folder, "page.md"))).toBe(false);
  });
});
