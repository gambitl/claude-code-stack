import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Io } from "../../src/io.js";
import type { Runner } from "../../src/orca/run.js";
import { readPlan } from "../../src/plan/read.js";
import { createRun, runFolder } from "../../src/run-state.js";

const PLAN = "docs/plans/2026-12-09-1-sample.md";

function setup(options: { auth?: boolean; text?: string } = {}) {
  const repo = realpathSync(mkdtempSync(join(tmpdir(), "after-publish-")));
  execFileSync("git", ["init", "-q"], { cwd: repo });
  mkdirSync(join(repo, "docs/plans"), { recursive: true });
  writeFileSync(join(repo, PLAN), "# plan\n");
  createRun(repo, "77", "#77", PLAN, readPlan(readFileSync(new URL("../fixtures/plans/approved.md", import.meta.url), "utf8")));
  const body = join(repo, "comment.md");
  writeFileSync(body, options.text ?? "Opened: {pull-request}\n");
  const calls: { command: string; args: string[] }[] = [];
  const run: Runner = async (command, args) => {
    calls.push({ command, args });
    if (command === "git" && args[0] === "rev-parse") return { kind: "ok", stdout: `${repo}\n` };
    if (command === "git") return { kind: "ok", stdout: "https://github.com/o/r.git\n" };
    if (command === "gh" && args[0] === "auth") return options.auth === false ? { kind: "failed", exitCode: 1 } : { kind: "ok", stdout: "" };
    return { kind: "ok", stdout: "" };
  };
  const out = { stdout: "", stderr: "" };
  const io = { stdout: (t: string) => void (out.stdout += t), stderr: (t: string) => void (out.stderr += t) } as Io;
  const call = async (args: string[]) => {
    const { trackerComment } = await import("../../src/commands/tracker-comment.js");
    return trackerComment(args, io, { cwd: repo, run, env: {} });
  };
  const file = (name: string) => join(runFolder(repo, "77"), "comments", name);
  const posted = () => calls.some((c) => c.args[0] === "issue");
  return { repo, body, out, call, file, posted };
}

describe("cstack tracker comment --after-publish", () => {
  it("saves the key, the tracker and the text in the run folder, and posts nothing", async () => {
    const s = setup();
    expect(await s.call(["#12", "--body-file", s.body, "--after-publish", "--run", "77"])).toBe(0);
    const saved = JSON.parse(readFileSync(s.file("12.json"), "utf8"));
    expect(saved).toMatchObject({ key: "#12", tracker: "github", text: "Opened: {pull-request}\n" });
    expect(typeof saved.time).toBe("string");
    expect(s.out.stdout).toBe(
      `Saved the text of ${s.body} as a waiting comment on '#12'. cstack publish posts it once the checks of the pull request are green.\n`,
    );
    expect(s.posted()).toBe(false);
  });

  it("saves the key of a bare number in its short form", async () => {
    const s = setup();
    expect(await s.call(["12", "--body-file", s.body, "--after-publish", "--run", "77"])).toBe(0);
    expect(JSON.parse(readFileSync(s.file("12.json"), "utf8")).key).toBe("#12");
  });

  it("refuses a text without {pull-request}, and saves nothing", async () => {
    const s = setup({ text: "No link here\n" });
    expect(await s.call(["#12", "--body-file", s.body, "--after-publish", "--run", "77"])).toBe(1);
    expect(s.out.stderr).toBe(
      `cstack: the comment file ${s.body} does not hold {pull-request}. Write {pull-request} where the link of the pull request goes, or post the comment now without --after-publish.\n`,
    );
    expect(existsSync(s.file("12.json"))).toBe(false);
  });

  it("replaces the text of a waiting comment that is not posted yet", async () => {
    const s = setup();
    expect(await s.call(["#12", "--body-file", s.body, "--after-publish", "--run", "77"])).toBe(0);
    writeFileSync(s.body, "Second: {pull-request}\n");
    expect(await s.call(["#12", "--body-file", s.body, "--after-publish", "--run", "77"])).toBe(0);
    expect(JSON.parse(readFileSync(s.file("12.json"), "utf8")).text).toBe("Second: {pull-request}\n");
  });

  it("refuses a ticket whose waiting comment publish.json records as posted", async () => {
    const s = setup();
    expect(await s.call(["#12", "--body-file", s.body, "--after-publish", "--run", "77"])).toBe(0);
    writeFileSync(
      join(runFolder(s.repo, "77"), "publish.json"),
      JSON.stringify({ pullRequest: "https://github.com/o/r/pull/1", pushes: [], comments: [{ key: "#12", time: "2026-12-09T10:00:00.000Z" }] }),
    );
    writeFileSync(s.body, "Second: {pull-request}\n");
    expect(await s.call(["12", "--body-file", s.body, "--after-publish", "--run", "77"])).toBe(1);
    expect(s.out.stderr).toBe(
      "cstack: the waiting comment on '#12' was posted at 2026-12-09T10:00:00.000Z. Post a new comment without --after-publish.\n",
    );
    expect(JSON.parse(readFileSync(s.file("12.json"), "utf8")).text).toBe("Opened: {pull-request}\n");
  });

  it("exits with 4 when no client can post, and saves nothing", async () => {
    const s = setup({ auth: false });
    expect(await s.call(["#12", "--body-file", s.body, "--after-publish", "--run", "77"])).toBe(4);
    expect(existsSync(s.file("12.json"))).toBe(false);
    expect(s.posted()).toBe(false);
  });

  it("refuses --plan, which this command no longer takes, as a usage error", async () => {
    const s = setup();
    expect(await s.call(["#12", "--body-file", s.body, "--after-publish", "--plan", PLAN])).toBe(2);
  });

  it("refuses --run without --after-publish as a usage error", async () => {
    const s = setup();
    expect(await s.call(["#12", "--body-file", s.body, "--run", "77"])).toBe(2);
    expect(s.out.stderr).toContain("--run works only with --after-publish.");
    expect(s.out.stderr).toContain("Usage: cstack tracker comment");
    expect(s.posted()).toBe(false);
  });
});
