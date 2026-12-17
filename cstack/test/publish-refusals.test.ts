import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { runFolder, type RunState, type StopRecord } from "../src/run-state.js";
import { saveReport } from "../src/report/reports.js";
import { detectForge } from "../src/publish/forge.js";
import { publish } from "../src/commands/publish.js";
import { commitLockPath } from "../src/commit-lock.js";
import { RUN_NAME, makePublishEnv, run, type PublishEnv } from "./helpers/publish-env.js";
import { collect, commitFiles, commitText, git } from "./helpers/repo.js";

// Every fake gh, glab and git call starts a process, so a full run needs more than the default 5 seconds.
vi.setConfig({ testTimeout: 30_000 });

const refused = (env: PublishEnv) => {
  expect(env.pushes()).toEqual([]);
  expect(env.calls().filter((c) => c.program !== "ssh")).toEqual([]);
};

describe("cstack publish refusals before any push", () => {
  const waiting = (extra: Partial<StopRecord> = {}) => (state: RunState): RunState => ({
    ...state,
    stops: [{ number: 1, time: "2026-12-01T10:00:00.000Z", topic: "architecture", question: "Which flag?\nA long second line.", ...extra }],
  });

  const buildOpen = (state: RunState): RunState => ({ ...state, phases: { ...state.phases, build: {} } });

  it("refuses while the build phase is open, with and without --checks-only, and names the commands to run", async () => {
    for (const args of [[], ["--checks-only"]]) {
      const env = makePublishEnv({ state: buildOpen });
      const { code, out } = await run(env, args);
      expect(code).toBe(1);
      expect(out.stderr).toContain("The build phase of the run 7 is still open, so nothing was pushed.");
      expect(out.stderr).toContain("`cstack next --done build --run 7`");
      expect(out.stderr).toContain("`cstack publish --run 7`");
      refused(env);
    }
  });

  it("lists the open build and a waiting stop in the one list", async () => {
    const env = makePublishEnv({ state: (state) => waiting()(buildOpen(state)) });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("still open");
    expect(out.stderr).toContain("Stop 1, about architecture, still waits for an answer");
    refused(env);
  });

  it("opens no pull request and pushes nothing while the build phase is open", async () => {
    const env = makePublishEnv({ state: buildOpen });
    env.scenario({ "gh pr create": { stdout: "https://github.com/o/r/pull/7\n" } });
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(1);
    expect(env.pushes()).toEqual([]);
    expect(env.calls().filter((c) => c.program === "gh")).toEqual([]);
  });

  it("still publishes a run state that 0.8.0 wrote with a closed build", async () => {
    const env = makePublishEnv({ state: (state) => ({ ...state, writtenBy: "0.8.0" }) });
    const { code } = await run(env, ["--checks-only"]);
    expect(code).toBe(0);
  });

  it("refuses a run whose stop waits for an answer, names the stop, and pushes nothing", async () => {
    const env = makePublishEnv({ state: waiting() });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain(
      'Stop 1, about architecture, still waits for an answer: "Which flag?". Ask the user for the answer first, as the verdict `stop` of `cstack guide check` says. Then record it with `cstack report submit answer --run 7`, and run `cstack publish --run 7` again.',
    );
    expect(out.stderr).not.toContain("A long second line.");
    refused(env);
  });

  it("refuses a missed stop with the moment after-build and no answer in the same way", async () => {
    const env = makePublishEnv({ state: waiting({ moment: "after-build", topic: "blocked", question: "The advisor stopped the build." }) });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("Stop 1, about blocked, still waits for an answer");
    refused(env);
  });

  it("removes control characters from the topic and the question of a stop", async () => {
    const env = makePublishEnv({ state: waiting({ question: "Which \u001b[31mflag?" }) });
    const { out } = await run(env);
    expect(out.stderr).toContain('"Which [31mflag?"');
    expect(out.stderr).not.toContain("\u001b");
  });

  it("refuses a run with no saved report of the independent reviewer, and names the command that saves it", async () => {
    const env = makePublishEnv();
    rmSync(join(runFolder(env.repo, RUN_NAME), "reports"), { recursive: true });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("holds no saved report of the independent reviewer");
    expect(out.stderr).toContain("`cstack report submit independent-review --run 7`");
    expect(out.stderr).toContain("Launch the independent reviewer, as `cstack guide build` says, then run `cstack publish --run 7` again.");
    refused(env);
  });

  it("refuses a line no new behaviour that the run state recorded after the newest report of the independent reviewer", async () => {
    const env = makePublishEnv({ state: (state) => ({ ...state, noNewBehaviour: { reason: "only moves code", time: "2999-01-01T00:00:00.000Z" } }) });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain('records the line "no new behaviour" at 2999-01-01T00:00:00.000Z, after the newest report of the independent reviewer at ');
    expect(out.stderr).toContain("Launch the independent reviewer again, so that it checks the reason, then run `cstack publish --run 7` again.");
    refused(env);
  });

  it("accepts a line no new behaviour that the run state recorded before the newest report", async () => {
    const env = makePublishEnv({ state: (state) => ({ ...state, noNewBehaviour: { reason: "only moves code", time: "2000-01-01T00:00:00.000Z" } }) });
    saveReport({ root: env.repo, run: RUN_NAME }, { kind: "independent-review", text: "Checked the reason." });
    const { out } = await run(env, ["--checks-only"]);
    expect(out.stderr).not.toContain("no new behaviour");
  });

  it("refuses a page whose place Pull request holds not yet, and names that place", async () => {
    const env = makePublishEnv({ page: (t) => t.replace(/## Pull request[\s\S]*$/, "## Pull request\n\nnot yet\n") });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("The place `## Pull request` of the page still holds `not yet`.");
    expect(out.stderr).toContain("then store the page again with `cstack page save <file> --run 7`.");
    refused(env);
  });

  it("refuses a run that stores no page, and names the missing page", async () => {
    const env = makePublishEnv();
    rmSync(join(runFolder(env.repo, RUN_NAME), "page"), { recursive: true });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain(`No page is stored for the run ${RUN_NAME}`);
    expect(out.stderr).toContain("Store the page with `cstack page save <file> --run 7`.");
    refused(env);
  });

  it("refuses a run state that still holds a plan path and stores no page, and never opens the plan file", async () => {
    const env = makePublishEnv({ state: (state) => ({ ...state, plan: "docs/plans/ready.md" } as RunState) });
    rmSync(join(runFolder(env.repo, RUN_NAME), "page"), { recursive: true });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("No page is stored");
    expect(out.stderr).not.toContain("ready.md");
    refused(env);
  });

  it("refuses a repository whose only record is a committed plan, pushes nothing and does not name the plan file", async () => {
    const env = makePublishEnv();
    rmSync(runFolder(env.repo, RUN_NAME), { recursive: true, force: true });
    commitText(env.repo, "# Plan\n\nStatus: ready for review\n", "docs/plans/only.md");
    const { code, out } = await run(env);
    expect(code).not.toBe(0);
    expect(out.stderr).not.toContain("only.md");
    expect(out.stdout).not.toContain("only.md");
    refused(env);
  });

  it("never reads a plan file in the source of the command", () => {
    const folder = join(import.meta.dirname, "..", "src");
    const files = [join(folder, "commands", "publish.ts"), ...readdirSync(join(folder, "publish")).map((name) => join(folder, "publish", name))];
    for (const file of files) expect(readFileSync(file, "utf8")).not.toMatch(/readPlan|planOfRun|approved\.js/);
  });

  // Each entry names an order that no message of `cstack publish` may give. Add the next rule as one more entry.
  const FORBIDDEN_ORDERS: { name: string; matches: (sentence: string) => boolean }[] = [
    {
      name: "an order to change .cstack/settings.json",
      matches: (sentence) =>
        sentence.includes(".cstack/settings.json") &&
        /^(?:["'`]|\$\{[^}]*\})*(?:add|raise|set|change|edit|update)\b/i.test(sentence.trim()),
    },
  ];

  it("never tells the reader in a message of the command to change the settings file", () => {
    const folder = join(import.meta.dirname, "..", "src");
    const files = [join(folder, "commands", "publish.ts"), ...readdirSync(join(folder, "publish")).map((name) => join(folder, "publish", name))];
    const found: string[] = [];
    for (const file of files) {
      const sentences = readFileSync(file, "utf8").split(/(?<=[.!?])\s+|\n/);
      for (const sentence of sentences) {
        for (const rule of FORBIDDEN_ORDERS) if (rule.matches(sentence)) found.push(`${file}: ${rule.name}: ${sentence.trim()}`);
      }
    }
    expect(found).toEqual([]);
  });

  it("refuses a page whose place Pull request has an empty body", async () => {
    const env = makePublishEnv({ page: (t) => t.replace(/````markdown[\s\S]*````/, "````markdown\n \n````") });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("has an empty body. Write the body, then store the page again with `cstack page save <file> --run 7`.");
    refused(env);
  });

  it("refuses a run state with no target branch, and pushes nothing", async () => {
    const env = makePublishEnv({ state: ({ targetBranch: _target, ...rest }) => rest });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("The run state holds no target branch. `cstack next` records the branch and the target branch of the run. You cannot write the run state, so tell the user.");
    refused(env);
  });

  it("refuses a run state with no branch, and pushes nothing", async () => {
    const env = makePublishEnv({ state: ({ branch: _branch, ...rest }) => rest });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("The run state holds no branch. `cstack next` records the branch and the target branch of the run. You cannot write the run state, so tell the user.");
    refused(env);
  });

  it("refuses a checked-out branch that differs from the run state", async () => {
    const env = makePublishEnv({ state: (state) => ({ ...state, branch: "other/branch" }) });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("The checked-out branch is gambitl/units, but the run state names the branch other/branch. Check out the branch other/branch, then run `cstack publish --run 7` again.");
    refused(env);
  });

  it("lists every broken rule in one message", async () => {
    const env = makePublishEnv({
      state: (state) => ({ ...state, branch: "other/branch" }),
      page: (t) => t.replace(/````markdown[\s\S]*````/, "````markdown\n \n````"),
    });
    writeFileSync(join(env.repo, "README.md"), "changed\n");
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("README.md");
    expect(out.stderr).toContain("other/branch");
    expect(out.stderr).toContain("Commit each of them, or restore it with `git restore -- <file>`, then run `cstack publish --run 7` again.");
    expect(out.stderr).toMatch(/body/i);
    refused(env);
  });

  it("refuses when the branch equals the target branch", async () => {
    const env = makePublishEnv({ state: (state) => ({ ...state, targetBranch: "gambitl/units" }) });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("same branch");
    expect(out.stderr).toContain("You cannot write the run state, so tell the user.");
    expect(env.pushes()).toEqual([]);
  });

  it("refuses a branch name that git does not accept", async () => {
    const env = makePublishEnv({ state: (state) => ({ ...state, targetBranch: "bad..name" }) });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain('The run state names the target branch "bad..name", which git does not accept as a branch name. You cannot write the run state, so tell the user.');
    refused(env);
  });

  it("tells how to create the local target branch when it does not exist", async () => {
    const env = makePublishEnv();
    git(env.repo, "branch", "-D", "main");
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr.split("\n")).toContain(
      "- The target branch main does not exist in this repository. Run `git branch --track main origin/main`, then run `cstack publish --run 7` again.",
    );
    refused(env);
  });

  it("reports a git log failure of the commit subjects, without the advice about the target branch", async () => {
    const env = makePublishEnv();
    mkdirSync(join(env.repo, ".cstack"), { recursive: true });
    writeFileSync(join(env.repo, ".cstack", "settings.json"), JSON.stringify({ version: 1, commitSubjectPattern: "^feat" }));
    Object.assign(env.deps.env!, { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "log.date", GIT_CONFIG_VALUE_0: "bogus" });
    const result = await run(env);
    expect(result.code).toBe(1);
    expect(result.out.stderr).toContain("- cstack could not read the commits of the branch to check their subjects: git log failed:");
    expect(result.out.stderr).toContain("Run `cstack publish --run 7` once more. If it fails again, tell the user what it printed.");
    expect(result.out.stderr).not.toContain("git branch --track");
    refused(env);
  });

  it("lists the rules in order: the stop, the reviewer, the uncommitted files, the place, the branch", async () => {
    const env = makePublishEnv({ state: (state) => ({ ...waiting()(state), branch: "other/branch" }) });
    rmSync(join(runFolder(env.repo, RUN_NAME), "reports"), { recursive: true });
    writeFileSync(join(env.repo, "README.md"), "changed\n");
    const { out } = await run(env);
    const at = (text: string) => out.stderr.indexOf(text);
    expect(at("Stop 1")).toBeGreaterThan(-1);
    expect(at("independent reviewer")).toBeGreaterThan(at("Stop 1"));
    expect(at("README.md")).toBeGreaterThan(at("independent reviewer"));
    expect(at("checked-out branch")).toBeGreaterThan(at("README.md"));
  });

  it("refuses a detached HEAD", async () => {
    const env = makePublishEnv();
    git(env.repo, "checkout", "--detach");
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("detached");
  });

  it("names both full file names of a staged rename", async () => {
    const env = makePublishEnv();
    commitFiles(env.repo, ["original-name.txt"]);
    git(env.repo, "mv", "original-name.txt", "renamed-name.txt");
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("renamed-name.txt");
    expect(out.stderr).toContain("original-name.txt");
    expect(env.pushes()).toEqual([]);
  });

  it("refuses while a marker of the run differs, and pushes nothing", async () => {
    const env = makePublishEnv({ state: waiting() });
    const marker = join(runFolder(env.repo, RUN_NAME), "patch-pending");
    mkdirSync(marker, { recursive: true });
    writeFileSync(join(marker, "marker.json"), JSON.stringify({ pid: 2 ** 31 - 2, fingerprints: { "README.md": "0".repeat(64) } }));
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("2 rule(s) are broken");
    expect(out.stderr).toContain("- An earlier temporary patch did not finish, and these files differ from their state before the patch:\n  README.md\n");
    expect(out.stderr).toContain(`Run \`cstack marker fix\`, which puts the files back and removes the marker ${marker}. Then run this command again.\n`);
    expect(out.stderr).not.toContain("delete the folder");
    expect(out.stderr.indexOf("temporary patch")).toBeLessThan(out.stderr.indexOf("Stop 1"));
    expect(existsSync(marker)).toBe(true);
    refused(env);
  });

  it("keeps a leftover marker whose files are back and pushes nothing while another process holds the commit lock", async () => {
    const env = makePublishEnv();
    const marker = join(runFolder(env.repo, RUN_NAME), "patch-pending");
    mkdirSync(marker, { recursive: true });
    const fingerprint = createHash("sha256").update(readFileSync(join(env.repo, "README.md"))).digest("hex");
    writeFileSync(join(marker, "marker.json"), JSON.stringify({ time: new Date().toISOString(), root: env.repo, fingerprints: { "README.md": fingerprint } }));
    const child = spawn("sleep", ["30"], { stdio: "ignore" });
    try {
      mkdirSync(dirname(commitLockPath(env.repo)), { recursive: true });
      writeFileSync(commitLockPath(env.repo), JSON.stringify({ unit: 7, pid: child.pid, time: new Date().toISOString() }));
      const { out, io } = collect();
      const code = await publish(["--run", RUN_NAME], io, { ...env.deps, lockWaitMs: 300 });
      expect(code).toBe(1);
      expect(out.stderr).toContain(
        `- Another unit commit holds the lock: unit 7, process ${child.pid}. cstack removes a leftover marker only while it holds this lock, so it removed nothing. Run this command again when that process ends.\n`,
      );
      expect(existsSync(marker)).toBe(true);
      refused(env);
    } finally {
      child.kill();
    }
  });

  it("does not touch a forge client before the rules pass", async () => {
    const env = makePublishEnv({ state: waiting() });
    await run(env);
    refused(env);
  });
});

describe("cstack publish input errors", () => {
  it("gives 3 for a broken settings file", async () => {
    const env = makePublishEnv();
    commitText(env.repo, "{", ".cstack/settings.json");
    const { code, out } = await run(env);
    expect(code).toBe(3);
    expect(out.stderr).toContain("settings.json");
  });

  it("gives 3 for a run that does not exist", async () => {
    const env = makePublishEnv();
    const { out, io } = collect();
    expect(await publish(["--run", "404"], io, env.deps)).toBe(3);
    expect(out.stderr).not.toBe("");
  });

  it.each([["--timeout", "0"], ["--poll", "abc"], ["--poll", "0"], ["--grace", "-1"], ["--timeout", "1.5"]])(
    "gives 2 for %s %s",
    async (flag, value) => {
      const env = makePublishEnv();
      const { code, out } = await run(env, [flag, value]);
      expect(code).toBe(2);
      expect(out.stderr).toContain("Usage: cstack publish");
    },
  );

  it("gives 2 for an unknown positional argument", async () => {
    const env = makePublishEnv();
    expect((await run(env, ["now"])).code).toBe(2);
  });
});

describe("cstack publish finds the forge", () => {
  const setRemote = (env: PublishEnv, url: string) => git(env.repo, "config", "remote.origin.url", url);

  it("gives 4 when gh is not logged in for github.com", async () => {
    const env = makePublishEnv();
    env.scenario({ "gh auth status": { code: 1 } });
    const { code, out } = await run(env);
    expect(code).toBe(4);
    expect(out.stderr).toContain("github.com");
    expect(out.stderr).toContain("gh");
    expect(out.stderr).toContain("Tell the user what to install or what to log in to: `gh` for GitHub with `gh auth login`, or `glab` for GitLab with `glab auth login`. Then run `cstack publish --run 7` again.");
    expect(env.pushes()).toEqual([]);
  });

  it("gives 4 for an unknown host, names both clients and hides the credentials", async () => {
    const env = makePublishEnv();
    setRemote(env, "https://user:secret-token@gitlab.example.org/group/r.git");
    env.scenario({ "gh auth status": { code: 1 }, "glab auth status": { code: 1 } });
    const { code, out } = await run(env);
    expect(code).toBe(4);
    expect(out.stderr).toContain("gitlab.example.org");
    expect(out.stderr).toContain("gh is not logged in");
    expect(out.stderr).toContain("glab is not logged in");
    expect(out.stderr).not.toContain("secret-token");
    expect(out.stderr).toContain("Tell the user what to install or what to log in to:");
    expect(env.pushes()).toEqual([]);
  });

  it("gives 4 and names the remote when it is a local path", async () => {
    const env = makePublishEnv();
    setRemote(env, "/tmp/some-bare.git");
    const { code, out } = await run(env);
    expect(code).toBe(4);
    expect(out.stderr).toContain("/tmp/some-bare.git");
    expect(out.stderr).toContain("Tell the user that cstack finds no forge for this repository.");
    expect(out.stderr).not.toContain("log in");
    expect(env.pushes()).toEqual([]);
  });

  it("asks ssh for the real host of an alias, and finds GitLab", () => {
    const env = makePublishEnv();
    setRemote(env, "git@work-alias:group/r.git");
    env.scenario({
      "gh auth status": { code: 1 },
      "glab auth status --hostname gitlab.example.org": { code: 0 },
      "glab auth status": { code: 1 },
      "ssh -G work-alias": { stdout: "user git\nhostname gitlab.example.org\n" },
    });
    expect(detectForge(env.repo, env.deps.env)).toEqual({
      ok: true,
      kind: "gitlab",
      host: "gitlab.example.org",
      repoArg: "https://gitlab.example.org/group/r",
    });
    expect(env.calls().some((c) => c.program === "ssh" && c.args.join(" ") === "-G work-alias")).toBe(true);
  });

  it("keeps the port of an https remote for glab -R, but not for gh --repo, and not for auth status", () => {
    const glab = makePublishEnv();
    setRemote(glab, "https://gitlab.example.org:8443/group/r.git");
    glab.scenario({ "gh auth status": { code: 1 }, "glab auth status": { code: 0 } });
    expect(detectForge(glab.repo, glab.deps.env)).toEqual({
      ok: true,
      kind: "gitlab",
      host: "gitlab.example.org",
      repoArg: "https://gitlab.example.org:8443/group/r",
    });
    expect(glab.calls().every((c) => c.args.join(" ") === "auth status --hostname gitlab.example.org")).toBe(true);

    const gh = makePublishEnv();
    setRemote(gh, "https://ghe.example.org:8443/o/r.git");
    expect(detectForge(gh.repo, gh.deps.env)).toEqual({ ok: true, kind: "github", host: "ghe.example.org", repoArg: "ghe.example.org/o/r" });
  });

  it("uses gh on github.com with the repository argument", () => {
    const env = makePublishEnv();
    expect(detectForge(env.repo, env.deps.env)).toEqual({ ok: true, kind: "github", host: "github.com", repoArg: "github.com/o/r" });
    expect(env.calls().map((c) => c.program)).toEqual(["gh"]);
  });
});

describe("cstack publish refuses the home folder path", () => {
  /** Writes a file with the given lines and commits it. Returns the short id of the commit. */
  const commitLines = (env: PublishEnv, file: string, lines: string[]) => {
    writeFileSync(join(env.repo, file), `${lines.join("\n")}\n`);
    git(env.repo, "add", file);
    git(env.repo, "commit", "-m", `chore: add ${file}`);
    return git(env.repo, "log", "-1", "--format=%h");
  };
  const clean = (env: PublishEnv, stderr: string) => {
    expect(stderr).not.toContain("someone");
    expect(stderr).not.toContain(env.home);
  };

  it("refuses a commit that adds a line with the home folder, and names the file, the line and the commit", async () => {
    const env = makePublishEnv();
    const id = commitLines(env, "notes.md", ["first", `see ${env.home}/projects/x`]);
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(env.pushes()).toEqual([]);
    expect(out.stderr).toContain("`notes.md` line 2");
    expect(out.stderr).toContain(id);
    expect(out.stderr).toContain("~/projects/x");
    clean(env, out.stderr);
  });

  it("names git commit --fixup and the rebase onto the ref that it compared with", async () => {
    const env = makePublishEnv();
    commitLines(env, "notes.md", [`see ${env.home}/projects/x`]);
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain(
      "These places hold a path in your home folder, which this push would make public. Remove the path from each place. A later commit that removes it is not enough, because the push still sends the commit that adds it. For a line of a file, remove the path in a new commit made with `git commit --fixup=<commit>`, where `<commit>` is the commit that the line names. Then run `git -c sequence.editor=: rebase -i --autosquash origin/main`, which folds that commit into the one that added the path without opening an editor. For a commit message, stop and ask the user, because git cannot reword a commit message without an editor.\n",
    );
    expect(out.stderr).not.toContain("so rewrite that commit");
    clean(env, out.stderr);
  });

  it("matches only a real home folder path, not a longer name", async () => {
    const env = makePublishEnv();
    commitLines(env, "notes.md", [
      "/home/user/app",
      `${env.home}2/x`,
      `${env.home}.old/x`,
      `${env.home}/projects/x`,
      `see ${env.home}.`,
      `cd ${env.home}`,
    ]);
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("`notes.md` line 4");
    expect(out.stderr).toContain("`notes.md` line 5");
    expect(out.stderr).toContain("`notes.md` line 6");
    expect(out.stderr).not.toMatch(/line [123],/);
    clean(env, out.stderr);
  });

  it("still names a commit whose line a later commit removes", async () => {
    const env = makePublishEnv();
    const id = commitLines(env, "notes.md", [`${env.home}/projects/x`]);
    commitLines(env, "notes.md", ["gone"]);
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain(`added by commit ${id}`);
    expect(env.pushes()).toEqual([]);
    clean(env, out.stderr);
  });

  it("ignores a line that the target branch already had", async () => {
    const env = makePublishEnv();
    git(env.repo, "checkout", "main");
    commitLines(env, "old.md", [`${env.home}/projects/old`]);
    git(env.repo, "push", "origin", "main");
    git(env.repo, "checkout", "gambitl/units");
    git(env.repo, "rebase", "main");
    commitLines(env, "new.md", [`${env.home}/projects/new`]);
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("`new.md`");
    expect(out.stderr).not.toContain("old.md");
    expect(env.pushes().filter((l) => l.startsWith("refs/heads/gambitl/units"))).toEqual([]);
    clean(env, out.stderr);
  });

  it("finds the real path of a home folder that is a symbolic link", async () => {
    const env = makePublishEnv();
    const real = realpathSync(mkdtempSync(join(tmpdir(), "cstack-real-")));
    const link = join(env.home, "..", "link-home");
    symlinkSync(real, link);
    env.deps.env!.HOME = link;
    commitLines(env, "notes.md", [`${real}/projects/x`]);
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("`notes.md` line 1");
    expect(out.stderr).toContain("~/projects/x");
    expect(out.stderr).not.toContain(real);
    expect(env.pushes()).toEqual([]);
  });

  it("refuses when there is no target ref to compare with", async () => {
    const env = makePublishEnv();
    git(env.repo, "update-ref", "-d", "refs/remotes/origin/main");
    git(env.repo, "branch", "-D", "main");
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("origin/main");
    expect(out.stderr).toContain("git fetch origin main");
    expect(out.stderr).toContain("`cstack publish --run 7` again");
    expect(env.pushes()).toEqual([]);
  });

  it("refuses when git log fails", async () => {
    const env = makePublishEnv();
    Object.assign(env.deps.env!, { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "log.date", GIT_CONFIG_VALUE_0: "bogus" });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("cstack could not read the commits of the push");
    expect(out.stderr).toContain("Run `cstack publish --run 7` once more. If it fails again, tell the user what it printed.");
    expect(env.pushes()).toEqual([]);
  });

  it("still reads an older commit when a later commit adds a file with a NUL byte after byte 8000", async () => {
    const env = makePublishEnv();
    writeFileSync(join(env.repo, "leak.md"), `${env.home}/projects/x\n`);
    git(env.repo, "add", "leak.md");
    git(env.repo, "commit", "-m", "docs: add the leak");
    writeFileSync(join(env.repo, "late-nul.txt"), `${"a".repeat(9000)}\0b\n`);
    git(env.repo, "add", "late-nul.txt");
    git(env.repo, "commit", "-m", "chore: add a file with a late NUL byte");
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(env.pushes()).toEqual([]);
    expect(out.stderr).toContain("`leak.md` line 1");
    clean(env, out.stderr);
  });

  it("reads the right lines when git is set to join hunks with context", async () => {
    const env = makePublishEnv();
    Object.assign(env.deps.env!, { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "diff.interHunkContext", GIT_CONFIG_VALUE_0: "5" });
    const ten = Array.from({ length: 10 }, (_, i) => `line ${i + 1}`);
    writeFileSync(join(env.repo, "a.txt"), `${ten.join("\n")}\n`);
    writeFileSync(join(env.repo, "b.txt"), "one\ntwo\nthree\nfour\nfive\n");
    git(env.repo, "add", "a.txt", "b.txt");
    git(env.repo, "commit", "-m", "docs: add two files");
    ten[1] = "changed 2";
    ten[5] = "changed 6";
    writeFileSync(join(env.repo, "a.txt"), `${ten.join("\n")}\n`);
    const nine = ["1", "2", "3", "4", "5", "6", "7", "8", `${env.home}/projects/x`];
    writeFileSync(join(env.repo, "b.txt"), `${nine.join("\n")}\n`);
    git(env.repo, "add", "a.txt", "b.txt");
    git(env.repo, "commit", "-m", "docs: change two files");
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(env.pushes()).toEqual([]);
    expect(out.stderr).toContain("`b.txt` line 9");
    clean(env, out.stderr);
  });

  it("refuses a commit message that holds the home folder", async () => {
    const env = makePublishEnv();
    writeFileSync(join(env.repo, "plain.md"), "nothing here\n");
    git(env.repo, "add", "plain.md");
    git(env.repo, "commit", "-m", `fix: move ${env.home}/x`);
    const id = git(env.repo, "log", "-1", "--format=%h");
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(env.pushes()).toEqual([]);
    expect(out.stderr).toContain(`the message of commit ${id}`);
    expect(out.stderr).toContain("~/x");
    clean(env, out.stderr);
  });

  it("stops the shown path at the end of its line", async () => {
    const env = makePublishEnv();
    writeFileSync(join(env.repo, "plain.md"), "nothing here\n");
    git(env.repo, "add", "plain.md");
    git(env.repo, "commit", "-m", `fix: move ${env.home}/x`, "-m", "next paragraph");
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(env.pushes()).toEqual([]);
    expect(out.stderr).toContain(": `~/x`\n");
    expect(out.stderr).not.toContain("next");
    clean(env, out.stderr);
  });

  it("leaves out the commits that the remote branch already has", async () => {
    const env = makePublishEnv();
    commitLines(env, "a.md", [`${env.home}/projects/a`]);
    git(env.repo, "push", "origin", "gambitl/units");
    commitLines(env, "b.md", [`${env.home}/projects/b`]);
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("`b.md`");
    expect(out.stderr).not.toContain("a.md");
    clean(env, out.stderr);
  });

  it("lists at most 20 places", async () => {
    const env = makePublishEnv();
    commitLines(env, "many.md", Array.from({ length: 22 }, () => `${env.home}/x`));
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr.match(/`many\.md` line/g)).toHaveLength(20);
    expect(out.stderr).toContain("and 2 more places");
    clean(env, out.stderr);
  });

  it("refuses a pull request title that holds the home folder", async () => {
    const env = makePublishEnv({ page: (t, home) => t.replace("feat(cli): read the page", `feat(cli): read ${home}/t`) });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(env.pushes()).toEqual([]);
    expect(out.stderr).toContain("the pull request title");
    expect(out.stderr).toContain("~/t");
    clean(env, out.stderr);
  });

  it("refuses a pull request body that holds the home folder", async () => {
    const env = makePublishEnv({ page: (t, home) => t.replace("It reads the page.", `It reads \`${home}/b\`.`) });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(env.pushes()).toEqual([]);
    expect(out.stderr).toContain("the pull request body");
    expect(out.stderr).toContain("~/b");
    clean(env, out.stderr);
  });

  it("does not refuse a line when the home folder is the root folder", async () => {
    const env = makePublishEnv();
    env.deps.env!.HOME = "/";
    commitLines(env, "notes.md", ["a / b"]);
    env.scenario({ "gh pr create": { stdout: "Creating pull request\nhttps://github.com/o/r/pull/7\n" } });
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(env.pushes()).toHaveLength(1);
  });

  it("does not refuse a line when the home folder is empty", async () => {
    const env = makePublishEnv();
    env.deps.env!.HOME = "";
    commitLines(env, "notes.md", ["a / b"]);
    env.scenario({ "gh pr create": { stdout: "Creating pull request\nhttps://github.com/o/r/pull/7\n" } });
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(env.pushes()).toHaveLength(1);
  });

  it("ignores a final slash of the home folder", async () => {
    const env = makePublishEnv();
    env.deps.env!.HOME = `${env.home}/`;
    commitLines(env, "notes.md", [`${env.home}/projects/x`]);
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(env.pushes()).toEqual([]);
    expect(out.stderr).toContain("~/projects/x");
    clean(env, out.stderr);
  });
});

describe("cstack publish checks the commit subjects", () => {
  const LINK = "https://github.com/o/r/pull/7";
  const created = { "gh pr create": { stdout: `${LINK}\n` } };
  const PATTERN = "^(docs|feat)(\\([a-z]+\\))?: ";
  const REPO_PATTERN = "^((docs|chore)(\\([a-z-]+\\))?|[a-z]+\\((cli|skill|tests)\\)): \\S";
  const SETTINGS = ".cstack/settings.json";
  const withPattern = (env: PublishEnv, pattern = PATTERN) => {
    mkdirSync(join(env.repo, ".cstack"), { recursive: true });
    writeFileSync(join(env.repo, SETTINGS), JSON.stringify({ version: 1, commitSubjectPattern: pattern }));
  };
  const add = (env: PublishEnv, message: string) => {
    git(env.repo, "commit", "--allow-empty", "-m", message);
    return git(env.repo, "log", "-1", "--format=%h");
  };
  const unitPushes = (env: PublishEnv) => env.pushes().filter((p) => p.startsWith("refs/heads/gambitl/units"));

  it("refuses a commit whose subject does not match, names its short hash and its subject, and pushes nothing", async () => {
    const env = makePublishEnv();
    withPattern(env);
    const short = add(env, "wip");
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(1);
    refused(env);
    expect(out.stderr).toContain(`${short} "wip"`);
  });

  it("gives the whole reason word for word, with the pattern, the base and the advice to reword the commits", async () => {
    const env = makePublishEnv();
    withPattern(env);
    const short = add(env, "wip");
    const { out } = await run(env, ["--grace", "0"]);
    expect(out.stderr).toContain(
      `These commits have a subject that does not match the pattern \`${PATTERN}\` of \`commitSubjectPattern\` in \`.cstack/settings.json\`: ${short} "wip". Only the user may rewrite them, because a run cannot use \`git commit --amend\`. In their own terminal, the user runs \`git rebase -i --rebase-merges ${short}^\`, marks each of these commits \`reword\`, and changes only the first line of its message. Stop and ask the user to reword these commits. Run \`cstack publish --run 7\` again only after the answer of the user.`,
    );
  });

  it("starts the advice at the parent of the oldest refused commit, and lists the refused commits from the oldest", async () => {
    const env = makePublishEnv();
    withPattern(env);
    const first = add(env, "wip one");
    add(env, "feat: fine");
    const last = add(env, "wip two");
    const { out } = await run(env, ["--grace", "0"]);
    expect(out.stderr).toContain(`${first} "wip one", ${last} "wip two"`);
    expect(out.stderr).toContain(`git rebase -i --rebase-merges ${first}^`);
  });

  it("pushes when every subject matches, then refuses a new commit whose subject does not match", async () => {
    const env = makePublishEnv();
    withPattern(env);
    env.scenario(created);
    const first = await run(env, ["--grace", "0"]);
    expect(first.code).toBe(0);
    expect(unitPushes(env)).toHaveLength(1);
    const short = add(env, "wip");
    const second = await run(env, ["--grace", "0"]);
    expect(second.code).toBe(1);
    expect(unitPushes(env)).toHaveLength(1);
    expect(second.out.stderr).toContain(`${short} "wip"`);
  });

  it("never names a merge commit, but names a commit that the merge brings in", async () => {
    const env = makePublishEnv();
    withPattern(env);
    const main = git(env.repo, "symbolic-ref", "--short", "HEAD");
    git(env.repo, "checkout", "-q", "-b", "side");
    add(env, "side work");
    git(env.repo, "checkout", "-q", main);
    git(env.repo, "merge", "--no-ff", "-m", "Merge branch side", "side");
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(1);
    expect(out.stderr).toContain(`"side work"`);
    expect(out.stderr).not.toContain("Merge branch side");
  });

  it("refuses a subject that does not match, then pushes the same commits once the settings no longer hold commitSubjectPattern", async () => {
    const env = makePublishEnv();
    withPattern(env);
    env.scenario(created);
    add(env, "wip");
    const first = await run(env, ["--grace", "0"]);
    expect(first.code).toBe(1);
    expect(unitPushes(env)).toEqual([]);
    rmSync(join(env.repo, SETTINGS));
    const second = await run(env, ["--grace", "0"]);
    expect(second.code).toBe(0);
    expect(unitPushes(env)).toHaveLength(1);
  });

  it("refuses a fix commit without a scope made after the review, with the pattern of this repository", async () => {
    const env = makePublishEnv();
    withPattern(env, REPO_PATTERN);
    const short = add(env, "fix: apply the review findings");
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(1);
    refused(env);
    expect(out.stderr).toContain(`${short} "fix: apply the review findings"`);
    expect(out.stderr).not.toContain("feat(cli): unit 1");
  });

  it("quotes only the first line of a message whose first paragraph has two lines", async () => {
    const env = makePublishEnv();
    withPattern(env);
    add(env, "wip first line\nsecond line");
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(1);
    expect(out.stderr).toContain(`"wip first line"`);
    expect(out.stderr).not.toContain("second line");
  });

  it("removes control characters from the subject and the pattern in the message", async () => {
    const env = makePublishEnv();
    withPattern(env, "^(docs|feat)(\\([a-z]+\\))?: |\u0007");
    add(env, "wip \u001b[31mred");
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(1);
    expect(out.stderr).toContain(`"wip [31mred"`);
    expect(out.stderr).not.toContain("\u001b");
    expect(out.stderr).not.toContain("\u0007");
  });

  it("does not let a commit message fake a record with the old separator bytes", async () => {
    const env = makePublishEnv();
    withPattern(env, "^(docs|feat)(\\([a-z]+\\))?: ");
    env.scenario(created);
    add(env, "feat(cli): fine\n\nbody\u001e\u001b[31mRED\u001fok");
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(out.stderr).not.toContain("RED");
  });
});
