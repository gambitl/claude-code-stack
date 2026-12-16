import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { spawn } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { readPlan } from "../src/plan/read.js";
import { runFolder } from "../src/run-state.js";
import { detectForge } from "../src/publish/forge.js";
import { publish } from "../src/commands/publish.js";
import { isTestFile } from "../src/test-files.js";
import { commitLockPath } from "../src/commit-lock.js";
import { PLAN_PATH, RUN_NAME, makePublishEnv, type Answer, type PublishEnv } from "./helpers/publish-env.js";
import { collect, commitFiles, commitPlan, git } from "./helpers/plan-repo.js";

// Every fake gh, glab and git call starts a process, so a full run needs more than the default 5 seconds.
vi.setConfig({ testTimeout: 30_000 });

async function run(env: PublishEnv, args: string[] = []) {
  const { out, io } = collect();
  const code = await publish(["--run", RUN_NAME, ...args], io, env.deps);
  return { code, out };
}

const END_MARK = "<!-- cstack: end of the checks at the push -->";
const NO_E2E_LINE = "This repository has no integration or end-to-end test, because `.cstack/settings.json` has no `testCommands.endToEnd`.";

const refused = (env: PublishEnv) => {
  expect(env.pushes()).toEqual([]);
  expect(env.calls().filter((c) => c.program !== "ssh")).toEqual([]);
};

describe("cstack publish refusals before any push", () => {
  it("refuses a plan whose blocking question is open, and names the question", async () => {
    const env = makePublishEnv({
      plan: (t) =>
        t.replace("## Blocking questions\n\nnone", "## Blocking questions\n\n### Question 1: Which flag\nLong?\n- For: the maintainer\n- Answer: open"),
    });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("Blocking question 1 (Which flag)");
    expect(env.pushes()).toEqual([]);
  });

  it("refuses a plan whose Status is not ready for review", async () => {
    const env = makePublishEnv({ plan: (t) => t.replace("Status: ready for review", "Status: review") });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("Status is `review`");
    expect(env.pushes()).toEqual([]);
  });

  it("lists every broken rule in one message", async () => {
    const env = makePublishEnv({
      plan: (t) =>
        t
          .replace("Branch: gambitl/units", "Branch: other/branch")
          .replace("Some words.", "")
          .replace("```bash\n## not a heading of the plan\nnpm test\n```\n\n## Summary\n\nIt reads the plan.\n", ""),
    });
    writeFileSync(join(env.repo, "README.md"), "changed\n");
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("README.md");
    expect(out.stderr).toContain("other/branch");
    expect(out.stderr).toMatch(/body/i);
    expect(env.pushes()).toEqual([]);
  });

  it("refuses when Branch equals Target branch", async () => {
    const env = makePublishEnv({ plan: (t) => t.replace("Target branch: main", "Target branch: gambitl/units") });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("same branch");
    expect(env.pushes()).toEqual([]);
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
    const env = makePublishEnv({ plan: (t) => t.replace("Status: ready for review", "Status: review") });
    const marker = join(runFolder(env.repo, RUN_NAME), "patch-pending");
    mkdirSync(marker, { recursive: true });
    writeFileSync(join(marker, "marker.json"), JSON.stringify({ pid: 2 ** 31 - 2, fingerprints: { "README.md": "0".repeat(64) } }));
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("2 rule(s) are broken");
    expect(out.stderr).toContain("- An earlier temporary patch did not finish, and these files differ from their state before the patch:\n  README.md\n");
    expect(out.stderr).toContain(`Run \`cstack marker fix\`, which puts the files back and removes the marker ${marker}. Then run this command again.\n`);
    expect(out.stderr).not.toContain("delete the folder");
    expect(out.stderr.indexOf("temporary patch")).toBeLessThan(out.stderr.indexOf("Status is"));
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
    const env = makePublishEnv({ plan: (t) => t.replace("Status: ready for review", "Status: review") });
    await run(env);
    refused(env);
  });
});

const MISSING = (n: number) => `- Unit ${n} has no commit with its trailer and no Blocked line.`;
const unitText = (n: number) =>
  `### Unit ${n}: Thing ${n}\n- Minimum code: Write a${n}.\n- Refactor: None.\n- Commit message: \`feat(cli): add a${n}\`\n- Depends on: none\n\n`;
const withUnits = (...numbers: number[]) => (t: string) =>
  t.replace("## Documentation duties", `${numbers.map(unitText).join("")}## Documentation duties`);
const CANNOT_TELL = "cstack cannot tell which units have a commit:";

describe("cstack publish refuses while a unit is not done", () => {
  it("refuses a unit with no commit and no Blocked line, and names it", async () => {
    const env = makePublishEnv({ plan: withUnits(4) });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain(MISSING(4));
    refused(env);
  });

  it("names every such unit, in the order of the plan", async () => {
    const env = makePublishEnv({ plan: withUnits(4, 5) });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain(MISSING(4));
    expect(out.stderr).toContain(MISSING(5));
    expect(out.stderr.indexOf(MISSING(4))).toBeLessThan(out.stderr.indexOf(MISSING(5)));
    refused(env);
  });

  it("never names a blocked unit", async () => {
    const env = makePublishEnv({ plan: withUnits(4) });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain(MISSING(4));
    expect(out.stderr).not.toContain("Unit 3 ");
  });

  it("lists the unit rule after the Status rule and before the uncommitted files rule", async () => {
    const env = makePublishEnv({
      plan: (t) => withUnits(4)(t.replace("Status: ready for review", "Status: review")),
    });
    writeFileSync(join(env.repo, "README.md"), "changed\n");
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr.startsWith("cstack publish: nothing was pushed, because 3 rule(s) are broken.")).toBe(true);
    const status = out.stderr.indexOf("Status is `review`");
    const unit = out.stderr.indexOf(MISSING(4));
    const readme = out.stderr.indexOf("README.md");
    expect(status).toBeGreaterThan(-1);
    expect(unit).toBeGreaterThan(status);
    expect(readme).toBeGreaterThan(unit);
    refused(env);
  });

  it("tells how to create the local target branch when it does not exist", async () => {
    const env = makePublishEnv();
    git(env.repo, "branch", "-D", "main");
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr.split("\n")).toContain(
      `- ${CANNOT_TELL} The target branch "main" does not exist. Run \`git branch --track main origin/main\`, then run \`cstack publish\` again.`,
    );
    refused(env);
  });

  it("reports a git log failure without the advice about the target branch", async () => {
    const env = makePublishEnv();
    vi.stubEnv("GIT_CONFIG_COUNT", "1");
    vi.stubEnv("GIT_CONFIG_KEY_0", "log.date");
    vi.stubEnv("GIT_CONFIG_VALUE_0", "bogus");
    let result;
    try {
      result = await run(env);
    } finally {
      vi.unstubAllEnvs();
    }
    expect(result.code).toBe(1);
    expect(result.out.stderr).toContain(`- ${CANNOT_TELL} git log failed:`);
    expect(result.out.stderr).not.toContain("git branch --track");
    refused(env);
  });
});

describe("cstack publish input errors", () => {
  it("gives 3 for a broken settings file", async () => {
    const env = makePublishEnv();
    commitPlan(env.repo, "{", ".cstack/settings.json");
    const { code, out } = await run(env);
    expect(code).toBe(3);
    expect(out.stderr).toContain("settings.json");
  });

  it("gives 3 for a missing plan file", async () => {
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
    expect(env.pushes()).toEqual([]);
  });

  it("gives 4 and names the remote when it is a local path", async () => {
    const env = makePublishEnv();
    setRemote(env, "/tmp/some-bare.git");
    const { code, out } = await run(env);
    expect(code).toBe(4);
    expect(out.stderr).toContain("/tmp/some-bare.git");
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

describe("cstack publish pushes once and opens the pull request on GitHub", () => {
  const LINK = "https://github.com/o/r/pull/7";
  const branchRef = "refs/heads/gambitl/units";
  const head = (env: PublishEnv) => git(env.repo, "rev-parse", "HEAD");
  const record = (env: PublishEnv) =>
    JSON.parse(readFileSync(join(runFolder(env.repo, RUN_NAME), "publish.json"), "utf8"));
  const creates = (env: PublishEnv) => env.calls().filter((c) => c.program === "gh" && c.args.slice(0, 2).join(" ") === "pr create");
  const created = { "gh pr create": { stdout: `Creating pull request\n${LINK}\n` } };

  it("makes one push, creates the pull request once and records both", async () => {
    const env = makePublishEnv();
    env.scenario(created);
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(env.pushes()).toEqual([`${branchRef} ${head(env)}`]);
    const plan = readPlan(readFileSync(join(env.repo, PLAN_PATH), "utf8"));
    expect(creates(env)).toHaveLength(1);
    const args = creates(env)[0].args;
    expect(args).toEqual(expect.arrayContaining(["--base", "main", "--head", "gambitl/units", `--title=${plan.pullRequest!.title}`]));
    expect(env.bodies()).toHaveLength(1);
    expect(env.bodies()[0].startsWith(`${plan.pullRequest!.body}\n\n`)).toBe(true);
    expect(env.bodies()[0]).toContain(NO_E2E_LINE);
    for (const c of env.calls().filter((c) => c.program === "gh" && c.args[0] === "pr")) {
      expect(c.args.join(" ")).toContain("--repo github.com/o/r");
    }
    expect(record(env)).toMatchObject({ pullRequest: LINK, pushes: [{ commit: head(env) }] });
    expect(out.stdout).toContain(LINK);
  });

  it("opens no second pull request after a new commit, and pushes once more", async () => {
    const env = makePublishEnv();
    env.scenario(created);
    await run(env, ["--grace", "0"]);
    commitFiles(env.repo, ["a.txt"]);
    env.scenario({
      "gh pr list": { stdout: JSON.stringify([{ url: LINK, headRefOid: "x", isCrossRepository: false }]) },
      [`gh pr view ${LINK} --repo github.com/o/r --json body`]: { stdout: JSON.stringify({ body: "Old body." }) },
      "gh pr edit": { stdout: `${LINK}\n` },
    });
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(creates(env)).toHaveLength(1);
    expect(env.pushes()).toHaveLength(2);
    expect(record(env).pushes).toHaveLength(2);
    expect(record(env).pullRequest).toBe(LINK);
  });

  it("drops the checks result of the previous push as soon as a new push is recorded", async () => {
    const env = makePublishEnv();
    env.scenario(created);
    await run(env, ["--grace", "0"]);
    expect(record(env).checks).toBe("no check ran");
    commitFiles(env.repo, ["a.txt"]);
    env.scenario({ "gh pr list": { code: 1, stderr: "boom\n" } });
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(record(env).pushes).toHaveLength(2);
    expect(record(env).checks).toBeUndefined();
  });

  it("makes no push when nothing is new", async () => {
    const env = makePublishEnv();
    env.scenario(created);
    await run(env, ["--grace", "0"]);
    env.scenario({
      "gh pr list": { stdout: JSON.stringify([{ url: LINK, headRefOid: "x", isCrossRepository: false }]) },
      [`gh pr view ${LINK} --repo github.com/o/r --json body`]: { stdout: JSON.stringify({ body: "Old body." }) },
      "gh pr edit": { stdout: `${LINK}\n` },
    });
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(env.pushes()).toHaveLength(1);
  });

  it("never forces a push when the remote branch has a commit that the local branch lacks", async () => {
    const env = makePublishEnv();
    env.scenario(created);
    git(env.repo, "checkout", "-q", "-b", "other", "main");
    commitFiles(env.repo, ["other.txt"]);
    git(env.repo, "push", "-q", "origin", `other:${branchRef}`);
    git(env.repo, "checkout", "-q", "gambitl/units");
    const before = env.pushes().length;
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(1);
    expect(out.stderr).toContain("never forces a push");
    expect(env.pushes()).toHaveLength(before);
    expect(creates(env)).toHaveLength(0);
  });

  it("passes a hostile title and a body with backticks byte for byte, and runs no shell", async () => {
    const env = makePublishEnv({
      plan: (t) => t.replace("Title: feat(cli): read the plan file", "Title: x $(touch pwned) `id`").replace("It reads the plan.", "Body `touch pwned2` $(touch pwned3)"),
    });
    env.scenario(created);
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(creates(env)[0].args).toContain("--title=x $(touch pwned) `id`");
    expect(env.bodies()[0]).toContain("Body `touch pwned2` $(touch pwned3)");
    for (const f of ["pwned", "pwned2", "pwned3"]) expect(existsSync(join(env.repo, f))).toBe(false);
  });

  it("never pushes a tag, even with push.followTags", async () => {
    const env = makePublishEnv();
    env.scenario(created);
    git(env.repo, "tag", "v9.9.9");
    git(env.repo, "config", "push.followTags", "true");
    await run(env, ["--grace", "0"]);
    expect(env.pushes()).toEqual([`${branchRef} ${head(env)}`]);
  });

  it("ignores a pull request from another repository", async () => {
    const env = makePublishEnv();
    env.scenario({ ...created, "gh pr list": { stdout: JSON.stringify([{ url: "https://github.com/o/r/pull/1", headRefOid: "x", isCrossRepository: true }]) } });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(creates(env)).toHaveLength(1);
    expect(out.stdout).toContain(LINK);
  });

  it("gives 5 when the pull request cannot be created, and keeps the push on record", async () => {
    const env = makePublishEnv();
    env.scenario({ "gh pr create": { code: 1, stderr: "boom https://user:tok@github.com/x\n" } });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(out.stderr).toContain("boom");
    expect(out.stderr).not.toContain("tok@");
    expect(record(env)).toMatchObject({ pullRequest: "", pushes: [{ commit: head(env) }] });
  });
});

describe("cstack publish brings the branch up to date and runs the tests", () => {
  const LINK = "https://github.com/o/r/pull/7";
  const branchRef = "refs/heads/gambitl/units";
  const scenario = { "gh pr create": { stdout: `${LINK}\n` } };
  const head = (env: PublishEnv) => git(env.repo, "rev-parse", "HEAD");
  const branchPushes = (env: PublishEnv) => env.pushes().filter((p) => p.startsWith(branchRef));
  const marker = (env: PublishEnv) => join(runFolder(env.repo, RUN_NAME), "publish-tests.json");
  const settings = (env: PublishEnv, value: object) => commitPlan(env.repo, JSON.stringify({ version: 1, ...value }), ".cstack/settings.json");
  /** Puts a new commit on main of the bare remote, then goes back to the feature branch. */
  const moveMain = (env: PublishEnv, file = "main.txt") => {
    git(env.repo, "checkout", "-q", "main");
    commitFiles(env.repo, [file]);
    git(env.repo, "push", "-q", "origin", "main");
    git(env.repo, "checkout", "-q", "gambitl/units");
  };
  /** Gives the branch a new test that fails on the old code, and the settings a test command for the whole suite. */
  const proving = (env: PublishEnv, all: string, more: object = {}) => {
    mkdirSync(join(env.repo, "test"), { recursive: true });
    writeFileSync(join(env.repo, "src/feature.txt"), "x\n");
    writeFileSync(join(env.repo, "test/proves.test.ts"), "needs feature: src/feature.txt\n");
    git(env.repo, "add", "src/feature.txt", "test/proves.test.ts");
    git(env.repo, "commit", "-m", "chore: change");
    settings(env, { testCommands: { ...env.runner.commands, all }, ...more });
  };

  it("rebases onto the moved target, runs the tests and pushes once", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    proving(env, "touch tests-ran");
    moveMain(env);
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(existsSync(join(env.repo, "tests-ran"))).toBe(true);
    expect(git(env.repo, "merge-base", "--is-ancestor", "origin/main", "HEAD")).toBe("");
    expect(git(env.repo, "rev-list", "--merges", "origin/main..HEAD")).toBe("");
    expect(branchPushes(env)).toEqual([`${branchRef} ${head(env)}`]);
  });

  it("adds a merge commit with the setting merge", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    proving(env, "touch tests-ran", { integration: "merge" });
    moveMain(env);
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(git(env.repo, "rev-list", "--merges", "origin/main..HEAD").split("\n")).toHaveLength(1);
    expect(existsSync(join(env.repo, "tests-ran"))).toBe(true);
    expect(branchPushes(env)).toHaveLength(1);
  });

  it("runs no test when the target did not move", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    proving(env, "touch tests-ran");
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(existsSync(join(env.repo, "tests-ran"))).toBe(false);
    expect(branchPushes(env)).toHaveLength(1);
  });

  for (const integration of ["rebase", "merge"]) {
    it(`gives 8 on a conflict with ${integration}, names the file and leaves the branch as it was`, async () => {
      const env = makePublishEnv();
      env.scenario(scenario);
      settings(env, { integration });
      commitFiles(env.repo, ["clash.txt"]);
      const before = head(env);
      moveMain(env, "clash.txt");
      const { code, out } = await run(env, ["--grace", "0"]);
      expect(code).toBe(8);
      expect(out.stderr).toContain("clash.txt");
      expect(head(env)).toBe(before);
      expect(existsSync(join(env.repo, ".git", "rebase-merge"))).toBe(false);
      expect(existsSync(join(env.repo, ".git", "MERGE_HEAD"))).toBe(false);
      expect(env.pushes().filter((p) => p.startsWith(branchRef))).toEqual([]);
    });
  }

  it("gives 1 with no push when the tests fail, and writes the marker", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    settings(env, { testCommands: { all: "echo boom-line; exit 1" } });
    moveMain(env);
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(1);
    expect(out.stderr).toContain("boom-line");
    expect(out.stderr).toContain("next run will test again");
    expect(branchPushes(env)).toEqual([]);
    expect(JSON.parse(readFileSync(marker(env), "utf8"))).toMatchObject({ commit: head(env) });
  });

  it("hides the credentials of a URL in the printed test output", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    settings(env, { testCommands: { all: "echo https://user:tok-secret@example.org/x; exit 1" } });
    moveMain(env);
    const { out } = await run(env, ["--grace", "0"]);
    expect(out.stderr).toContain("https://example.org/x");
    expect(out.stderr).not.toContain("tok-secret");
  });

  it("tests again on the next run, still pushes nothing, then pushes once after a fix", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    proving(env, "test -f fixed.txt || { echo boom-line; exit 1; }");
    moveMain(env);
    await run(env, ["--grace", "0"]);
    const second = await run(env, ["--grace", "0"]);
    expect(second.code).toBe(1);
    expect(second.out.stderr).toContain("boom-line");
    expect(branchPushes(env)).toEqual([]);
    expect(existsSync(marker(env))).toBe(true);
    commitFiles(env.repo, ["fixed.txt"]);
    const third = await run(env, ["--grace", "0"]);
    expect(third.code).toBe(0);
    expect(existsSync(marker(env))).toBe(false);
    expect(branchPushes(env)).toHaveLength(1);
  });

  it("pushes anyway without testCommands, and says that the tests did not run", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    moveMain(env);
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(out.stdout + out.stderr).toContain("tests did not run because .cstack/settings.json has no testCommands");
    expect(branchPushes(env)).toHaveLength(1);
  });
});

describe("cstack publish waits for the checks of the pushed commit on GitHub", () => {
  const LINK = "https://github.com/o/r/pull/7";
  const head = (env: PublishEnv) => git(env.repo, "rev-parse", "HEAD");
  const record = (env: PublishEnv) =>
    JSON.parse(readFileSync(join(runFolder(env.repo, RUN_NAME), "publish.json"), "utf8"));
  const view = (oid: string) => ({ stdout: JSON.stringify({ headRefOid: oid }) });
  const check = (name: string, bucket: string) => ({ name, state: bucket.toUpperCase(), bucket, link: `https://ci.example/${name}` });
  const checks = (...list: ReturnType<typeof check>[]) => ({ stdout: JSON.stringify(list), code: list.some((c) => c.bucket === "pending") ? 8 : 0 });
  const base = { "gh pr create": { stdout: `${LINK}\n` } };
  const SECOND = 1000;

  it("waits for the pushed commit, never reports the old failure, and exits with 0", async () => {
    const env = makePublishEnv();
    const first = (await import("node:child_process")).execFileSync("git", ["-C", env.repo, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    env.scenario({
      ...base,
      "gh pr view": [view("0".repeat(40)), view(first)],
      "gh pr checks": checks(check("build", "pass")),
    });
    const { code, out } = await run(env, ["--grace", "0", "--poll", "20"]);
    expect(code).toBe(0);
    expect(out.stdout + out.stderr).not.toContain("old-failure");
    expect(env.calls().filter((c) => c.args.slice(0, 2).join(" ") === "pr checks")).toHaveLength(1);
    expect(record(env).checks).toMatch(/passed/);
    for (const c of env.calls().filter((c) => c.args.slice(0, 2).join(" ") === "pr view")) {
      expect(c.args).toEqual(expect.arrayContaining(["--repo", "github.com/o/r", "--json", "headRefOid"]));
    }
  });

  it("gives 6 with the name and link of a failed check", async () => {
    const env = makePublishEnv();
    env.scenario({ ...base, "gh pr checks": checks(check("lint", "fail"), check("build", "pass")) });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(6);
    expect(out.stderr).toContain("lint");
    expect(out.stderr).toContain("https://ci.example/lint");
    expect(record(env).checks).toMatch(/failed/);
  });

  it("strips control characters from the names of the checks", async () => {
    const env = makePublishEnv();
    env.scenario({ ...base, "gh pr checks": checks(check("bad\u001b[31mname\u009b", "fail")) });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(6);
    expect(out.stderr).toContain("bad[31mname");
    expect(out.stderr).not.toMatch(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/);
  });

  it("gives 6 for a cancelled check", async () => {
    const env = makePublishEnv();
    env.scenario({ ...base, "gh pr checks": checks(check("deploy", "cancel")) });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(6);
    expect(out.stderr).toContain("deploy");
  });

  it("gives 7 and names the checks that are still pending at the timeout", async () => {
    const env = makePublishEnv();
    env.scenario({ ...base, "gh pr checks": checks(check("slow", "pending"), check("build", "pass")) });
    const { code, out } = await run(env, ["--grace", "0", "--timeout", "1", "--poll", "20"]);
    expect(code).toBe(7);
    expect(out.stderr).toContain("slow");
    expect(out.stderr).not.toContain("build");
    expect(record(env).checks).toMatch(/timed out/);
  });

  it("gives 6 and names both when one check failed and one is pending at the timeout", async () => {
    const env = makePublishEnv();
    env.scenario({ ...base, "gh pr checks": checks(check("lint", "fail"), check("slow", "pending")) });
    const { code, out } = await run(env, ["--grace", "0", "--timeout", "1", "--poll", "20"]);
    expect(code).toBe(6);
    expect(out.stderr).toContain("lint");
    expect(out.stderr).toContain("slow");
  });

  it("says that no check ran, and exits with 0, when none appears within the grace period", async () => {
    const env = makePublishEnv();
    env.scenario(base);
    const start = env.clock.value;
    const { code, out } = await run(env, ["--grace", "30", "--poll", "10"]);
    expect(code).toBe(0);
    expect(out.stdout).toContain("no check ran");
    expect(out.stdout).not.toContain("merged results");
    expect(env.clock.value - start).toBeGreaterThanOrEqual(30 * SECOND);
    expect(record(env).checks).toMatch(/no check ran/);
  });

  it("does not end before the grace period, even when every check already passed", async () => {
    const env = makePublishEnv();
    env.scenario({ ...base, "gh pr checks": checks(check("build", "pass")) });
    const start = env.clock.value;
    const { code } = await run(env, ["--grace", "60", "--poll", "20"]);
    expect(code).toBe(0);
    expect(env.clock.value - start).toBeGreaterThanOrEqual(60 * SECOND);
  });

  it("waits exactly --poll seconds between two reads", async () => {
    const env = makePublishEnv();
    env.scenario({ ...base, "gh pr checks": [checks(check("build", "pending")), checks(check("build", "pass"))] });
    const start = env.clock.value;
    const { code } = await run(env, ["--grace", "0", "--poll", "20"]);
    expect(code).toBe(0);
    expect(env.clock.value - start).toBe(20 * SECOND);
  });

  it("gives 7 when the pull request never shows the pushed commit", async () => {
    const env = makePublishEnv();
    env.scenario({ ...base, "gh pr view": view("0".repeat(40)) });
    const { code, out } = await run(env, ["--grace", "0", "--timeout", "1", "--poll", "20"]);
    expect(code).toBe(7);
    expect(out.stderr).toContain(head(env).slice(0, 7));
    expect(env.calls().filter((c) => c.args.slice(0, 2).join(" ") === "pr checks")).toHaveLength(0);
  });

  it("gives 5 when gh pr checks fails without JSON and without the no checks message", async () => {
    const env = makePublishEnv();
    env.scenario({ ...base, "gh pr checks": { stderr: "boom\n", code: 1 } });
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
  });
});

describe("cstack publish on GitLab", () => {
  const HOST_URL = "https://gitlab.example.org/group/sub/r.git";
  const LINK = "https://gitlab.example.org/group/sub/r/-/merge_requests/12";
  const head = (env: PublishEnv) => git(env.repo, "rev-parse", "HEAD");
  const record = (env: PublishEnv) =>
    JSON.parse(readFileSync(join(runFolder(env.repo, RUN_NAME), "publish.json"), "utf8"));
  const glabCalls = (env: PublishEnv, sub: string) =>
    env.calls().filter((c) => c.program === "glab" && c.args.slice(0, 2).join(" ") === sub);
  const pipeline = (sha: string, status: string, jobs: { name: string; status: string }[] = []) => ({
    stdout: JSON.stringify({ id: 5, sha, status, web_url: "https://gitlab.example.org/group/sub/r/-/pipelines/5", jobs }),
  });
  const SECOND = 1000;

  const scenarioOf = (_env: PublishEnv) => ({
    "gh auth status": { code: 1 },
    "glab auth status": { code: 0 },
    "glab mr create": { stdout: `Creating merge request\n${LINK}\n` },
  });

  function gitlabEnv(answers: Record<string, Answer | Answer[]> = {}) {
    const env = makePublishEnv();
    git(env.repo, "config", "remote.origin.url", HOST_URL);
    git(env.repo, "config", `url.${env.bare}.insteadOf`, HOST_URL);
    env.scenario({
      "gh auth status": { code: 1 },
      "glab auth status": { code: 0 },
      "glab mr create": { stdout: `Creating merge request\n${LINK}\n` },
      ...answers,
    });
    return env;
  }

  it("creates the merge request with glab and passes the title and the body", async () => {
    const env = gitlabEnv();
    env.scenario({ ...scenarioOf(env), "glab ci get": pipeline(head(env), "success") });
    const { code } = await run(env, ["--grace", "0"]);
    const plan = readPlan(readFileSync(join(env.repo, PLAN_PATH), "utf8"));
    expect(code).toBe(0);
    expect(env.pushes()).toHaveLength(1);
    const create = glabCalls(env, "mr create");
    expect(create).toHaveLength(1);
    expect(create[0].args).toEqual(
      expect.arrayContaining(["--source-branch", "gambitl/units", "--target-branch", "main", `--title=${plan.pullRequest!.title}`, "--yes"]),
    );
    expect(env.bodies()).toHaveLength(1);
    expect(env.bodies()[0].startsWith(`${plan.pullRequest!.body}\n\n`)).toBe(true);
    expect(env.bodies()[0]).toContain(NO_E2E_LINE);
    expect(record(env)).toMatchObject({ pullRequest: LINK });
    expect(env.calls().filter((c) => c.program === "gh" && c.args[0] !== "auth")).toEqual([]);
  });

  it("carries -R with the full URL on every repository call of glab", async () => {
    const env = gitlabEnv();
    env.scenario({ ...scenarioOf(env), "glab ci get": pipeline(head(env), "success") });
    await run(env, ["--grace", "0"]);
    const repoCalls = env.calls().filter((c) => c.program === "glab" && c.args[0] !== "auth");
    expect(repoCalls.length).toBeGreaterThanOrEqual(3);
    for (const c of repoCalls) expect(c.args).toEqual(expect.arrayContaining(["-R", "https://gitlab.example.org/group/sub/r"]));
    for (const c of env.calls().filter((c) => c.program === "glab" && c.args[0] === "auth")) {
      expect(c.args).toEqual(["auth", "status", "--hostname", "gitlab.example.org"]);
    }
  });

  it("reads the pipeline with --merge-request and never with --branch", async () => {
    const env = gitlabEnv();
    env.scenario({
      "gh auth status": { code: 1 },
      "glab auth status": { code: 0 },
      "glab mr create": { stdout: `${LINK}\n` },
      "glab ci get": { stderr: "no pipeline found\n", code: 1 },
    });
    await run(env, ["--grace", "0"]);
    const ci = glabCalls(env, "ci get");
    expect(ci.length).toBeGreaterThan(0);
    expect(ci[0].args).toEqual(expect.arrayContaining(["--merge-request", "12", "--output", "json"]));
    expect(ci[0].args).not.toContain("--branch");
  });

  it("ignores the pipeline of an older commit, then gives 0 on success", async () => {
    const env = gitlabEnv();
    const sha = () => head(env);
    env.scenario({
      "gh auth status": { code: 1 },
      "glab auth status": { code: 0 },
      "glab mr create": { stdout: `${LINK}\n` },
      "glab ci get": [pipeline("0".repeat(40), "failed", [{ name: "old-failure", status: "failed" }]), pipeline(sha(), "success")],
    });
    // The grace period starts with the wait on GitLab, so it must be long enough to see the second pipeline.
    const { code, out } = await run(env, ["--grace", "30", "--poll", "20"]);
    expect(code).toBe(0);
    expect(out.stdout + out.stderr).not.toContain("old-failure");
    expect(glabCalls(env, "ci get").length).toBeGreaterThanOrEqual(2);
    expect(record(env).checks).toMatch(/passed/);
  });

  it("gives 6 with the pipeline link and the names of the failed jobs", async () => {
    const env = gitlabEnv();
    env.scenario({
      "gh auth status": { code: 1 },
      "glab auth status": { code: 0 },
      "glab mr create": { stdout: `${LINK}\n` },
      "glab ci get": pipeline(head(env), "failed", [
        { name: "unit", status: "failed" },
        { name: "lint", status: "success" },
        { name: "e2e", status: "failed" },
      ]),
    });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(6);
    expect(out.stderr).toContain("unit");
    expect(out.stderr).toContain("e2e");
    expect(out.stderr).not.toContain("lint");
    expect(out.stderr).toContain("https://gitlab.example.org/group/sub/r/-/pipelines/5");
  });

  it("gives 7 when the pipeline is still running at the timeout, and counts manual as running", async () => {
    for (const status of ["running", "manual"]) {
      const env = gitlabEnv();
      env.scenario({
        "gh auth status": { code: 1 },
        "glab auth status": { code: 0 },
        "glab mr create": { stdout: `${LINK}\n` },
        "glab ci get": pipeline(head(env), status),
      });
      const { code } = await run(env, ["--grace", "0", "--timeout", "1", "--poll", "20"]);
      expect(code).toBe(7);
    }
  });

  it("passes on skipped, and fails on canceled", async () => {
    const skipped = gitlabEnv();
    skipped.scenario({
      "gh auth status": { code: 1 },
      "glab auth status": { code: 0 },
      "glab mr create": { stdout: `${LINK}\n` },
      "glab ci get": pipeline(head(skipped), "skipped"),
    });
    expect((await run(skipped, ["--grace", "0"])).code).toBe(0);
    const canceled = gitlabEnv();
    canceled.scenario({
      "gh auth status": { code: 1 },
      "glab auth status": { code: 0 },
      "glab mr create": { stdout: `${LINK}\n` },
      "glab ci get": pipeline(head(canceled), "canceled"),
    });
    expect((await run(canceled, ["--grace", "0"])).code).toBe(6);
  });

  it("says that no check ran after the whole grace period without a pipeline", async () => {
    const env = gitlabEnv({ "glab ci get": { stderr: "No pipeline found for merge request\n", code: 1 } });
    const start = env.clock.value;
    const { code, out } = await run(env, ["--grace", "30", "--poll", "10"]);
    expect(code).toBe(0);
    expect(out.stdout).toContain("no check ran");
    expect(env.clock.value - start).toBeGreaterThanOrEqual(30 * SECOND);
    expect(out.stdout).toMatch(/does not recognise merged results pipelines/);
  });

  it("gives 5 when glab ci get fails for another reason", async () => {
    const env = gitlabEnv({ "glab ci get": { stderr: "boom\n", code: 1 } });
    expect((await run(env, ["--grace", "0"])).code).toBe(5);
  });

  it("reuses a merge request of this project and ignores one from a fork", async () => {
    const env = gitlabEnv();
    const fork = { web_url: "https://gitlab.example.org/fork/r/-/merge_requests/3", iid: 3, source_project_id: 9, target_project_id: 1 };
    const mine = { web_url: LINK, iid: 12, source_project_id: 1, target_project_id: 1 };
    env.scenario({
      "gh auth status": { code: 1 },
      "glab auth status": { code: 0 },
      "glab mr list": { stdout: JSON.stringify([fork, mine]) },
      "glab ci get": pipeline(head(env), "success"),
      "glab mr view": { stdout: JSON.stringify({ description: "Old description." }) },
      "glab mr update": { stdout: "" },
    });
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(glabCalls(env, "mr create")).toHaveLength(0);
    expect(glabCalls(env, "mr list")[0].args).toEqual(expect.arrayContaining(["--source-branch", "gambitl/units", "--output", "json"]));
    expect(glabCalls(env, "ci get")[0].args).toEqual(expect.arrayContaining(["--merge-request", "12"]));

    const only = gitlabEnv();
    only.scenario({
      "gh auth status": { code: 1 },
      "glab auth status": { code: 0 },
      "glab mr list": { stdout: JSON.stringify([fork]) },
      "glab mr create": { stdout: `${LINK}\n` },
      "glab ci get": pipeline(head(only), "success"),
    });
    await run(only, ["--grace", "0"]);
    expect(glabCalls(only, "mr create")).toHaveLength(1);
  });

  it("gives 4 when neither client is logged in", async () => {
    const env = gitlabEnv({ "glab auth status": { code: 1 } });
    const { code } = await run(env);
    expect(code).toBe(4);
    expect(env.pushes()).toEqual([]);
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
    expect(env.pushes()).toEqual([]);
  });

  it("refuses when git log fails", async () => {
    const env = makePublishEnv();
    Object.assign(env.deps.env!, { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "log.date", GIT_CONFIG_VALUE_0: "bogus" });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain("cstack could not read the commits of the push");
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
    const env = makePublishEnv({ plan: (t, home) => t.replace("feat(cli): read the plan file", `feat(cli): read ${home}/t`) });
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(env.pushes()).toEqual([]);
    expect(out.stderr).toContain("the pull request title");
    expect(out.stderr).toContain("~/t");
    clean(env, out.stderr);
  });

  it("refuses a pull request body that holds the home folder", async () => {
    const env = makePublishEnv({ plan: (t, home) => t.replace("It reads the plan.", `It reads \`${home}/b\`.`) });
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

describe("cstack publish runs the old tests before the push", () => {
  const LINK = "https://github.com/o/r/pull/7";
  const scenario = { "gh pr create": { stdout: `${LINK}\n` } };
  const OLD = "test/old.test.ts";
  const onMain = {
    [OLD]: "case keeps working: src/value.txt holds good\n",
    "test/other.test.ts": "case stays fine: README.md holds start\n",
    "src/value.txt": "good\n",
  };
  const envWithRunner = () => {
    const env = makePublishEnv({ onMain });
    commitPlan(env.repo, JSON.stringify({ version: 1, testCommands: env.runner.commands }), ".cstack/settings.json");
    proves(env);
    env.scenario(scenario);
    return env;
  };
  const change = (env: PublishEnv, files: Record<string, string>) => {
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(join(env.repo, file, ".."), { recursive: true });
      writeFileSync(join(env.repo, file), text);
    }
    git(env.repo, "add", ...Object.keys(files));
    git(env.repo, "commit", "-m", "chore: change");
  };
  // The branch also adds a new test that fails on the old code, so that the check of the new tests lets the push go.
  const NEWT = "test/proves.test.ts";
  const proves = (env: PublishEnv) => change(env, { "src/feature.txt": "x\n", [NEWT]: "needs feature: src/feature.txt\n" });
  // The check of the new tests runs first, once for each test file that HEAD holds and the branch added or changed. These runs are not counted.
  const ran = (env: PublishEnv) => {
    const files = git(env.repo, "diff", "--name-only", "--diff-filter=AMT", "main...HEAD").split("\n");
    return env.runner.log().slice(files.filter((f) => isTestFile(f)).length);
  };
  // The check of the new tests puts back the old code, so src/feature.txt is missing there. That run uses the real runner. The run of the old tests runs the given command.
  // The settings need {file} and {report} in the command, and cstack replaces only the first one. So the comment at the end holds them.
  const except = (env: PublishEnv, command: string, onOldCode = env.runner.commands.file) =>
    `if [ -f src/feature.txt ]; then ${command}; else ${onOldCode}; fi`.replaceAll("{file}", '"$1"').replaceAll("{report}", '"$2"') + " # {file} {report}";
  const weaken = (env: PublishEnv, value: string) =>
    change(env, { [OLD]: "case keeps working: README.md holds start\n", "src/value.txt": value });
  const record = (env: PublishEnv) => JSON.parse(readFileSync(join(runFolder(env.repo, RUN_NAME), "publish.json"), "utf8"));
  const pushedUnits = (env: PublishEnv) => env.pushes().filter((p) => p.startsWith("refs/heads/gambitl/units"));

  it("pushes a branch whose old test case fails on the new code, and prints an information line for the case", async () => {
    const env = envWithRunner();
    weaken(env, "bad\n");
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(ran(env)).toEqual([OLD, OLD]);
    expect(out.stdout).toContain(`publish: old test "${OLD}": "keeps working" fails on the new code, in the version on the target branch`);
    expect(out.stdout).toContain("publish: old tests: failed on commit ");
    expect(out.stderr).not.toContain("nothing was pushed");
    expect(pushedUnits(env)).toHaveLength(1);
    expect(env.bodies()[0]).toContain("These old cases fail on the new code. They report a change of behaviour, and they do not block the push:");
    expect(env.bodies()[0]).toContain(`- \`${OLD}\`: \`"keeps working"\`, in the version on the target branch.`);
    expect(record(env).oldTests.result).toBe("failed");
  });

  it("runs only the old test files, never the whole suite", async () => {
    const env = envWithRunner();
    weaken(env, "good\n");
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(out.stdout).toContain("cstack publish: the old tests ran on 1 file(s), and none of them blocks the push.");
    expect(ran(env)).toEqual([OLD]);
    expect(existsSync(join(env.repo, "all-ran"))).toBe(false);
    expect(record(env).oldTests.result).toBe("passed");
    expect(env.pushes().filter((p) => p.startsWith("refs/heads/gambitl/units"))).toHaveLength(1);
  });

  it("puts every test file back with the same fingerprint and leaves no marker", async () => {
    const env = envWithRunner();
    weaken(env, "bad\n");
    const before = readFileSync(join(env.repo, OLD), "utf8");
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(ran(env)).toEqual([OLD, OLD]);
    expect(readFileSync(join(env.repo, OLD), "utf8")).toBe(before);
    expect(git(env.repo, "status", "--porcelain", "--untracked-files=no")).toBe("");
    expect(existsSync(join(runFolder(env.repo, RUN_NAME), "publish-pending"))).toBe(false);
  });

  it("records that there was nothing to check when no old test changed, and pushes", async () => {
    const env = envWithRunner();
    change(env, { "test/new.test.ts": "case new one: README.md holds start\n" });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(out.stdout).toContain("cstack publish: no old test changed, so there was nothing to check.");
    expect(ran(env)).toEqual([]);
    expect(record(env).oldTests.result).toBe("nothing to check");
    expect(env.pushes().filter((p) => p.startsWith("refs/heads/gambitl/units"))).toHaveLength(1);
  });
  const shortHead = (env: PublishEnv) => git(env.repo, "rev-parse", "HEAD").slice(0, 7);

  it("prints the lines of the check once, with the words of cstack audit, when one old test file runs and passes", async () => {
    const env = envWithRunner();
    weaken(env, "good\n");
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    const commit = shortHead(env);
    expect(out.stdout).toContain(`publish: old tests: passed on commit ${commit}, 1 file run(s), 0 unstable case(s)`);
    expect(out.stdout).toContain(`publish: old test "${OLD}" in the version on the target branch: 1 case(s)`);
    expect(out.stdout.split("publish: old tests: ")).toHaveLength(2);
  });

  it("prints the line nothing to check on commit with the short commit when no old test changed", async () => {
    const env = envWithRunner();
    change(env, { "test/new.test.ts": "case new one: README.md holds start\n" });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(out.stdout).toContain(`publish: old tests: nothing to check on commit ${shortHead(env)}`);
  });

  it("prints the lines of the check when the checks still run at the timeout and it exits with 7", async () => {
    const env = envWithRunner();
    weaken(env, "good\n");
    const pending = [{ name: "slow", state: "PENDING", bucket: "pending", link: "https://ci.example/slow" }];
    env.scenario({ ...scenario, "gh pr checks": { stdout: JSON.stringify(pending), code: 8 } });
    const { code, out } = await run(env, ["--grace", "0", "--timeout", "1", "--poll", "20"]);
    expect(code).toBe(7);
    expect(out.stdout).toContain(`publish: old tests: passed on commit ${shortHead(env)}, 1 file run(s), 0 unstable case(s)`);
  });
  const UNIT_TEST = "test/unit.test.ts";
  const unitCommit = (env: PublishEnv, files: Record<string, string>, unit: number) => {
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(join(env.repo, file, ".."), { recursive: true });
      writeFileSync(join(env.repo, file), text);
    }
    git(env.repo, "add", ...Object.keys(files));
    git(env.repo, "commit", "-m", `feat(cli): unit ${unit}\n\nCstack-Unit: ${unit}`);
  };

  it("runs the version of unit 1 of a test that a review fix changed, and prints an information line for its failing case", async () => {
    const env = envWithRunner();
    unitCommit(env, { [UNIT_TEST]: "case guards the value: src/value.txt holds good\n" }, 1);
    change(env, { [UNIT_TEST]: "case guards the value: README.md holds start\n", "src/value.txt": "bad\n" });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(ran(env)).toEqual([UNIT_TEST, UNIT_TEST]);
    expect(out.stdout).toMatch(new RegExp(`publish: old test "${UNIT_TEST}": "guards the value" fails on the new code, in the version of unit 1 \\(commit [0-9a-f]{7}\\)`));
    expect(pushedUnits(env)).toHaveLength(1);
    expect(record(env).oldTests.result).toBe("failed");
    expect(readFileSync(join(env.repo, UNIT_TEST), "utf8")).toBe("case guards the value: README.md holds start\n");
    expect(existsSync(join(runFolder(env.repo, RUN_NAME), "publish-pending"))).toBe(false);
  });

  it("runs the version of unit 1 of a test that a review fix deleted, and prints an information line for its failing case", async () => {
    const env = envWithRunner();
    unitCommit(env, { [UNIT_TEST]: "case guards the value: src/value.txt holds good\n" }, 1);
    change(env, { "src/value.txt": "bad\n" });
    git(env.repo, "rm", "-q", UNIT_TEST);
    git(env.repo, "commit", "-m", "chore: delete the test");
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(ran(env)).toEqual([UNIT_TEST, UNIT_TEST]);
    expect(out.stdout).toContain(`publish: old test "${UNIT_TEST}": "guards the value" fails on the new code, in the version of unit 1`);
    expect(pushedUnits(env)).toHaveLength(1);
    expect(existsSync(join(env.repo, UNIT_TEST))).toBe(false);
    expect(git(env.repo, "status", "--porcelain", "--untracked-files=no")).toBe("");
  });

  const withCommands = (env: PublishEnv, file: string | undefined) => {
    const testCommands = file === undefined ? { all: "touch all-ran" } : { all: "touch all-ran", file, report: "junit" as const };
    commitPlan(env.repo, JSON.stringify({ version: 1, testCommands }), ".cstack/settings.json");
  };

  it("gives 3 when an old test needs checking and the settings declare no per-case report", async () => {
    const env = envWithRunner();
    weaken(env, "good\n");
    withCommands(env, undefined);
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(3);
    expect(out.stderr).toContain("cstack publish: a new or changed test needs checking on the old code, but the settings declare no per-case report, so cstack cannot see which case fails.");
    expect(out.stderr).toContain("Nothing was pushed.");
    expect(ran(env)).toEqual([]);
    expect(env.pushes().filter((p) => p.startsWith("refs/heads/gambitl/units"))).toEqual([]);
    expect(record(env).newTests.result).toBe("stopped");
  });

  it("gives 5 when an old test file writes no report, with every file back", async () => {
    const env = envWithRunner();
    weaken(env, "good\n");
    withCommands(env, except(env, "true {file} {report}"));
    const before = readFileSync(join(env.repo, OLD), "utf8");
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(out.stderr).toContain(`cstack publish: the old version of ${OLD} could not run, because it wrote no report that cstack can read:`);
    expect(out.stderr).toContain("Every file is back. Nothing was pushed.");
    expect(readFileSync(join(env.repo, OLD), "utf8")).toBe(before);
    expect(existsSync(join(runFolder(env.repo, RUN_NAME), "publish-pending"))).toBe(false);
    expect(env.pushes().filter((p) => p.startsWith("refs/heads/gambitl/units"))).toEqual([]);
    expect(record(env).oldTests.result).toBe("stopped");
  });

  it("gives 5 and keeps the marker when a test file is not back after the check, and the next call refuses", async () => {
    const env = envWithRunner();
    weaken(env, "good\n");
    withCommands(env, except(env, `echo changed >> "$1" && ${env.runner.commands.file}`));
    const first = await run(env, ["--grace", "0"]);
    expect(first.code).toBe(5);
    expect(first.out.stderr).toContain("These test files do not match the branch after cstack removed the old versions:");
    expect(first.out.stderr).toContain(OLD);
    expect(existsSync(join(runFolder(env.repo, RUN_NAME), "publish-pending"))).toBe(true);
    expect(env.pushes().filter((p) => p.startsWith("refs/heads/gambitl/units"))).toEqual([]);
    expect(record(env).oldTests.result).toBe("stopped");
    const second = await run(env, ["--grace", "0"]);
    expect(second.code).toBe(1);
    expect(ran(env)).toEqual([OLD]);
    expect(env.pushes().filter((p) => p.startsWith("refs/heads/gambitl/units"))).toEqual([]);
  });

  it("names cstack marker fix and the marker folder when a test file is not back after the check, and never git apply -R or the files of the marker", async () => {
    const env = envWithRunner();
    weaken(env, "good\n");
    withCommands(env, except(env, `echo changed >> "$1" && ${env.runner.commands.file}`));
    const first = await run(env, ["--grace", "0"]);
    expect(first.code).toBe(5);
    const marker = join(runFolder(env.repo, RUN_NAME), "publish-pending");
    expect(first.out.stderr).toContain(OLD);
    expect(first.out.stderr).toContain(
      `Put them back before anything else. Run \`cstack marker fix\`, which puts the files back and removes the marker ${marker}. Until then, \`cstack publish\` refuses to run. Nothing was pushed.\n`,
    );
    expect(first.out.stderr).not.toContain("git apply -R --recount");
    expect(first.out.stderr).not.toContain(`${marker}/files`);
  });

  it("gives 1 when HEAD moves while the old tests run", async () => {
    const env = envWithRunner();
    weaken(env, "good\n");
    withCommands(env, except(env, `git commit --allow-empty -q -m move && ${env.runner.commands.file}`));
    const before = git(env.repo, "rev-parse", "HEAD");
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(1);
    expect(out.stderr).toContain(`cstack publish: HEAD moved from ${before.slice(0, 7)} to `);
    expect(out.stderr).toContain("while the old tests ran, so the check does not cover the commit to push. Run cstack publish again. Nothing was pushed.");
    expect(ran(env)).toEqual([OLD]);
    expect(env.pushes().filter((p) => p.startsWith("refs/heads/gambitl/units"))).toEqual([]);
  });

  const SNAP = "test/snap.test.ts";
  const SNAP_FILE = "test/__snapshots__/snap.test.ts.snap";
  const SNAP_LINE = "snapshot prints the value: src/value.txt\n";
  const snapEnv = (plan?: (text: string) => string) => {
    const env = makePublishEnv({ onMain: { ...onMain, [SNAP]: SNAP_LINE, [SNAP_FILE]: "prints the value = good\n" }, ...(plan === undefined ? {} : { plan }) });
    commitPlan(env.repo, JSON.stringify({ version: 1, testCommands: env.runner.commands }), ".cstack/settings.json");
    proves(env);
    env.scenario(scenario);
    return env;
  };
  const changeSnapshot = (env: PublishEnv) => change(env, { "src/value.txt": "bad\n", [SNAP_FILE]: "prints the value = bad\n" });
  const SNAP_WORDS = `with its snapshot \`${SNAP_FILE}\` in the version on the target branch`;

  it("runs the test file that owns a changed snapshot with the old snapshot back, pushes, and names the case and the snapshot", async () => {
    const env = snapEnv();
    changeSnapshot(env);
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(ran(env)).toEqual([SNAP, SNAP]);
    expect(out.stdout).toContain(`publish: old test "${SNAP}" with its snapshot "${SNAP_FILE}": "prints the value" fails on the new code, in the version on the target branch`);
    expect(record(env).oldTests.runs[0].snapshot).toBe(SNAP_FILE);
    expect(pushedUnits(env)).toHaveLength(1);
    expect(env.bodies()[0]).toContain(`- \`${SNAP}\`: \`"prints the value"\`, ${SNAP_WORDS}.`);
  });

  it("puts a changed snapshot back with the same fingerprint after the run of the test file that owns it", async () => {
    const env = snapEnv();
    changeSnapshot(env);
    const before = readFileSync(join(env.repo, SNAP_FILE), "utf8");
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(ran(env)).toEqual([SNAP, SNAP]);
    expect(readFileSync(join(env.repo, SNAP_FILE), "utf8")).toBe(before);
    expect(git(env.repo, "status", "--porcelain", "--untracked-files=no")).toBe("");
    expect(existsSync(join(runFolder(env.repo, RUN_NAME), "publish-pending"))).toBe(false);
  });

  const TWO = "test/two.test.ts";
  const TWO_FILE = "test/__snapshots__/two.test.ts.snap";
  const twoEnv = () => {
    const files = { ...onMain, [TWO]: "snapshot first: src/first.txt\nsnapshot second: src/second.txt\n", [TWO_FILE]: "first = one\n", "src/first.txt": "one\n", "src/second.txt": "two\n" };
    const env = makePublishEnv({ onMain: files });
    commitPlan(env.repo, JSON.stringify({ version: 1, testCommands: env.runner.commands }), ".cstack/settings.json");
    proves(env);
    env.scenario(scenario);
    return env;
  };
  const checkTwo = async (env: PublishEnv, owner: string) => {
    vi.stubEnv("CI", "");
    try {
      const before = readFileSync(join(env.repo, TWO_FILE), "utf8");
      const { code, out } = await run(env, ["--grace", "0"]);
      expect(code).toBe(0);
      expect(ran(env)).toEqual([TWO, TWO]);
      expect(out.stdout).toContain(`publish: old test ${owner}: "second" fails on the new code, in the version on the target branch`);
      expect(readFileSync(join(env.repo, TWO_FILE), "utf8")).toBe(before);
      expect(git(env.repo, "status", "--porcelain", "--untracked-files=no")).toBe("");
      expect(existsSync(join(runFolder(env.repo, RUN_NAME), "publish-pending"))).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  };

  it("sets CI for the run of a test file whose snapshot changed, so that a missing entry fails and the snapshot is not written", async () => {
    const env = twoEnv();
    change(env, { [TWO_FILE]: "first = one\nsecond = two\n" });
    await checkTwo(env, `"${TWO}" with its snapshot "${TWO_FILE}"`);
  });

  it("sets CI for a test file that changed together with its snapshot", async () => {
    const env = twoEnv();
    change(env, { [TWO]: "snapshot first: src/first.txt\nsnapshot second: src/second.txt\n# edited\n", [TWO_FILE]: "first = one\nsecond = two\n" });
    await checkTwo(env, `"${TWO}"`);
  });

  it("runs a test file that changed together with its snapshot once for each version, and counts the runs in its last line", async () => {
    const env = snapEnv();
    unitCommit(env, { [SNAP]: `${SNAP_LINE}snapshot second: src/value.txt\n`, [SNAP_FILE]: "prints the value = good\nsecond = good\n" }, 1);
    change(env, { [SNAP]: `${SNAP_LINE}snapshot second: src/value.txt\nsnapshot third: src/value.txt\n`, [SNAP_FILE]: "prints the value = good\nsecond = good\nthird = good\n" });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(ran(env)).toEqual([SNAP, SNAP]);
    expect(out.stdout).toContain("cstack publish: the old tests ran on 2 file(s), and none of them blocks the push.");
  });

  it("gives 5 when the test file that owns a changed snapshot writes no report, and names the snapshot", async () => {
    const env = snapEnv();
    changeSnapshot(env);
    withCommands(env, except(env, "true {file} {report}"));
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(out.stderr).toContain(`cstack publish: the test file ${SNAP}, with its snapshot \`${SNAP_FILE}\` in the version on the target branch, could not run, because it wrote no report that cstack can read:`);
    expect(out.stderr).toContain("Every file is back. Nothing was pushed.");
  });

  it("runs a failing file once more, lets a case that fails and then passes through, and lists it as unstable in the body of the new pull request", async () => {
    const env = makePublishEnv({ onMain: { ...onMain, [OLD]: "case keeps working: src/value.txt holds good\nflaky wobbles\n" } });
    commitPlan(env.repo, JSON.stringify({ version: 1, testCommands: env.runner.commands }), ".cstack/settings.json");
    proves(env);
    // The check of the new tests runs the changed file first, so it must not use up the first failure of the unstable case.
    const counters = join(dirname(env.runner.commands.file.split(" ")[1]), "flaky-*");
    withCommands(env, except(env, env.runner.commands.file, `${env.runner.commands.file}; rc=$?; rm -f ${counters}; exit $rc`));
    env.scenario(scenario);
    change(env, { [OLD]: "case keeps working: src/value.txt holds good\nflaky wobbles\nflaky extra\n", "src/other.txt": "x\n" });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(ran(env)).toEqual([OLD, OLD]);
    expect(pushedUnits(env)).toHaveLength(1);
    const body = env.bodies()[0];
    expect(body).toContain("These cases failed once and then passed, so they look unstable:");
    expect(body).toContain(`- \`${OLD}\`: \`"wobbles"\`, in the version on the target branch.`);
    const runs = record(env).oldTests.runs;
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ file: OLD, rerun: true, failedTwice: [], unstable: ["wobbles"] });
    expect(record(env).oldTests.result).toBe("passed");
    expect(out.stderr).not.toContain("fail on the new code");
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

  it("gives the whole reason word for word, with the pattern, the base and the advice to keep the Cstack-Unit line", async () => {
    const env = makePublishEnv();
    withPattern(env);
    const short = add(env, "wip");
    const { out } = await run(env, ["--grace", "0"]);
    expect(out.stderr).toContain(
      `These commits have a subject that does not match the pattern \`${PATTERN}\` of \`commitSubjectPattern\` in \`.cstack/settings.json\`: ${short} "wip". Only the user may rewrite them, because a run cannot use \`git commit --amend\`. In their own terminal, the user runs \`git rebase -i --rebase-merges ${short}^\`, marks each of these commits \`reword\`, and changes only the first line of its message. The \`Cstack-Unit\` line must stay, because \`cstack publish\` finds the commit of a unit by that line.`,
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

describe("cstack publish posts the waiting comments", () => {
  const LINK = "https://github.com/o/r/pull/7";
  const passing = { stdout: JSON.stringify([{ name: "build", state: "PASS", bucket: "pass", link: "https://ci.example/build" }]), code: 0 };
  const failing = { stdout: JSON.stringify([{ name: "lint", state: "FAIL", bucket: "fail", link: "https://ci.example/lint" }]), code: 0 };
  const waiting = (env: PublishEnv, number: string, text = `The pull request is {pull-request}.`) => {
    const folder = join(runFolder(env.repo, RUN_NAME), "comments");
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, `${number}.json`), JSON.stringify({ key: `#${number}`, tracker: "github", text, time: "2026-11-19T12:00:00.000Z" }));
  };
  const record = (env: PublishEnv) => JSON.parse(readFileSync(join(runFolder(env.repo, RUN_NAME), "publish.json"), "utf8"));
  const posts = (env: PublishEnv) => env.calls().filter((c) => c.program === "gh" && c.args.slice(0, 3).join(" ").startsWith("issue comment 12"));

  it("posts a waiting comment once after green checks, with the link of the pull request in place of {pull-request}", async () => {
    const env = makePublishEnv();
    waiting(env, "12", "See {pull-request} and again {pull-request}.");
    env.scenario({ "gh pr create": { stdout: `${LINK}\n` }, "gh pr checks": passing, "gh issue comment": { stdout: "" } });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(posts(env)).toHaveLength(1);
    expect(env.bodies().filter((b) => b.includes("See "))).toEqual([`See ${LINK} and again ${LINK}.`]);
    expect(out.stdout).toContain("Posted the waiting comment on '#12'.");
    expect(record(env).comments).toEqual([{ key: "#12", time: expect.any(String) }]);
  });

  it("does not post a comment again that publish.json records as posted", async () => {
    const env = makePublishEnv();
    waiting(env, "12");
    waiting(env, "13", "Other {pull-request}.");
    const folder = runFolder(env.repo, RUN_NAME);
    writeFileSync(join(folder, "publish.json"), JSON.stringify({ pullRequest: "", pushes: [], comments: [{ key: "#12", time: "2026-11-19T12:30:00.000Z" }] }));
    env.scenario({ "gh pr create": { stdout: `${LINK}\n` }, "gh pr checks": passing, "gh issue comment": { stdout: "" } });
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(posts(env)).toHaveLength(0);
    expect(env.calls().some((c) => c.program === "gh" && c.args.slice(0, 3).join(" ").startsWith("issue comment 13"))).toBe(true);
    expect(record(env).comments.map((c: { key: string }) => c.key)).toEqual(["#12", "#13"]);
  });

  it("never posts a waiting comment when the checks failed, and names it", async () => {
    const env = makePublishEnv();
    waiting(env, "12");
    waiting(env, "13");
    env.scenario({ "gh pr create": { stdout: `${LINK}\n` }, "gh pr checks": failing, "gh issue comment": { stdout: "" } });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(6);
    expect(out.stderr).toContain("lint");
    expect(out.stderr).toContain("These waiting comments wait for green checks, and the next cstack publish posts them: '#12', '#13'.");
    expect(env.calls().filter((c) => c.args[0] === "issue")).toEqual([]);
  });

  it("exits with 5 and names a comment whose post fails, and the next cstack publish posts it", async () => {
    const env = makePublishEnv();
    waiting(env, "12");
    env.scenario({
      "gh pr create": { stdout: `${LINK}\n` },
      "gh pr checks": passing,
      "gh issue comment": [{ stderr: "boom\u001b[31m", code: 1 }, { stdout: "" }],
    });
    const first = await run(env, ["--grace", "0"]);
    expect(first.code).toBe(5);
    expect(first.out.stderr).toContain("cstack publish: All checks passed. The pull request is open, but 1 waiting comment(s) could not be posted. The next cstack publish posts them.\n- '#12': ");
    expect(first.out.stderr).not.toContain("\u001b");
    expect(record(env).comments ?? []).toEqual([]);
    const second = await run(env, ["--grace", "0"]);
    expect(second.code).toBe(0);
    expect(posts(env)).toHaveLength(2);
    expect(record(env).comments).toEqual([{ key: "#12", time: expect.any(String) }]);
  });
});

describe("cstack publish runs the integration and end-to-end tests", () => {
  const LINK = "https://github.com/o/r/pull/7";
  const branchRef = "refs/heads/gambitl/units";
  const scenario = { "gh pr create": { stdout: `${LINK}\n` } };
  const all = (o: { stdout: string; stderr: string }) => o.stdout + o.stderr;
  const head = (env: PublishEnv) => git(env.repo, "rev-parse", "HEAD");
  // The branch adds a new test that fails on the old code, so that the check of the new tests lets the push go. The settings keep the per-case runner and set the commands of the case.
  const settings = (env: PublishEnv, value: { testCommands: object }) => {
    mkdirSync(join(env.repo, "test"), { recursive: true });
    writeFileSync(join(env.repo, "src/feature.txt"), "x\n");
    writeFileSync(join(env.repo, "test/proves.test.ts"), "needs feature: src/feature.txt\n");
    git(env.repo, "add", "src/feature.txt", "test/proves.test.ts");
    git(env.repo, "commit", "-m", "chore: change");
    commitPlan(env.repo, JSON.stringify({ version: 1, testCommands: { ...env.runner.commands, ...value.testCommands } }), ".cstack/settings.json");
  };
  const record = (env: PublishEnv) => JSON.parse(readFileSync(join(runFolder(env.repo, RUN_NAME), "publish.json"), "utf8"));
  const branchPushes = (env: PublishEnv) => env.pushes().filter((p) => p.startsWith(branchRef));

  it("refuses the push with 1 when testCommands.endToEnd fails, and pushes nothing", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    settings(env, { testCommands: { all: "true", endToEnd: "echo e2e-boom; exit 1" } });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(1);
    expect(all(out)).toContain("e2e-boom");
    expect(all(out)).toContain("nothing was pushed");
    expect(branchPushes(env)).toEqual([]);
    expect(env.calls().filter((c) => c.program === "gh" && c.args.slice(0, 2).join(" ") === "pr create")).toEqual([]);
  });

  it("pushes once when testCommands.endToEnd passes, and says so in the output and in the body of the new pull request", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    settings(env, { testCommands: { all: "true", endToEnd: "touch e2e-ran" } });
    const { code, out } = await run(env, ["--grace", "0"]);
    const short = head(env).slice(0, 7);
    const line = `The integration and end-to-end tests of \`testCommands.endToEnd\` passed on commit \`${short}\` before the push.`;
    expect(code).toBe(0);
    expect(existsSync(join(env.repo, "e2e-ran"))).toBe(true);
    expect(branchPushes(env)).toEqual([`${branchRef} ${head(env)}`]);
    expect(all(out)).toContain(`publish: integration and end-to-end tests: passed on commit ${short}`);
    expect(env.bodies()).toHaveLength(1);
    expect(env.bodies()[0].endsWith(`\n\n${line}\n${END_MARK}`)).toBe(true);
  });

  it("says in the output and in the body of the new pull request that the repository has no integration or end-to-end test", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    settings(env, { testCommands: { all: "true" } });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(branchPushes(env)).toHaveLength(1);
    expect(all(out)).toContain("publish: integration and end-to-end tests: none, because .cstack/settings.json has no testCommands.endToEnd");
    expect(env.bodies()[0].endsWith(`\n\n${NO_E2E_LINE}\n${END_MARK}`)).toBe(true);
  });

  it("keeps the commit where testCommands.endToEnd passed in publish.json, and does not run it again on the next call", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    settings(env, { testCommands: { all: "true", endToEnd: "echo run >> e2e-count" } });
    const first = await run(env, ["--grace", "0"]);
    expect(first.code).toBe(0);
    expect(record(env).endToEndPassed).toBe(head(env));
    const second = await run(env, ["--grace", "0"]);
    expect(second.code).toBe(0);
    expect(readFileSync(join(env.repo, "e2e-count"), "utf8").trim().split("\n")).toHaveLength(1);
    expect(all(second.out)).toContain("passed on commit");
    expect(all(second.out)).toContain("in an earlier run");
  });

  it("runs testCommands.endToEnd after the full suite of an update", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    settings(env, { testCommands: { all: "touch all-ran", endToEnd: "test -f all-ran && touch e2e-ran" } });
    git(env.repo, "checkout", "-q", "main");
    commitFiles(env.repo, ["main.txt"]);
    git(env.repo, "push", "-q", "origin", "main");
    git(env.repo, "checkout", "-q", "gambitl/units");
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(existsSync(join(env.repo, "e2e-ran"))).toBe(true);
  });
});

describe("cstack publish runs the new tests on the old code before the push", () => {
  const LINK = "https://github.com/o/r/pull/7";
  const scenario = { "gh pr create": { stdout: `${LINK}\n` } };
  const NEW = "test/new.test.ts";
  const OLD = "test/old.test.ts";
  const onMain = {
    [OLD]: "case keeps working: src/value.txt holds good\n",
    "src/value.txt": "good\n",
  };
  const envWith = (withSettings = true) => {
    const env = makePublishEnv({ onMain });
    if (withSettings) commitPlan(env.repo, JSON.stringify({ version: 1, testCommands: env.runner.commands }), ".cstack/settings.json");
    env.scenario(scenario);
    return env;
  };
  const change = (env: PublishEnv, files: Record<string, string>) => {
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(join(env.repo, file, ".."), { recursive: true });
      writeFileSync(join(env.repo, file), text);
    }
    git(env.repo, "add", ...Object.keys(files));
    git(env.repo, "commit", "-m", "chore: change");
  };
  const record = (env: PublishEnv) => JSON.parse(readFileSync(join(runFolder(env.repo, RUN_NAME), "publish.json"), "utf8"));
  const pushedUnits = (env: PublishEnv) => env.pushes().filter((p) => p.startsWith("refs/heads/gambitl/units"));
  const marker = (env: PublishEnv) => join(runFolder(env.repo, RUN_NAME), "publish-pending");
  const WAYS_OUT =
    "Write or fix a test that fails without the code of this branch. When the ticket adds no new behaviour, such as a refactoring or a change of documentation, add the line `No new behaviour: <the reason>` to `## Implementation units` in the plan, above the first unit.";

  it("refuses a branch whose new and changed tests all pass on the old code, lists the cases and pushes nothing", async () => {
    const env = envWith();
    change(env, { "src/value.txt": "better\n", [NEW]: "case still true: README.md holds start\ncase also true: README.md holds start\n" });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(1);
    expect(env.runner.log()).toContain(NEW);
    expect(out.stderr).toContain("cstack publish: nothing was pushed, because no case of the new and changed tests fails on the old code, so they prove no change.");
    expect(out.stderr).toContain(WAYS_OUT);
    expect(out.stdout).toContain(`publish: new test "${NEW}": "still true" passes on the old code`);
    expect(out.stdout).toContain(`publish: new test "${NEW}": "also true" passes on the old code`);
    expect(pushedUnits(env)).toEqual([]);
    expect(record(env).newTests.result).toBe("nothing fails");
  });

  it("pushes a branch with one new case that fails on the old code", async () => {
    const env = envWith();
    change(env, { "src/value.txt": "bad\n", [NEW]: "case value changed: src/value.txt holds bad\ncase readme: README.md holds start\n" });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(env.runner.log()).toContain(NEW);
    expect(out.stdout).toContain(`publish: new test "${NEW}": "value changed" fails on an assertion`);
    expect(out.stdout).toContain(`publish: new test "${NEW}": "readme" passes on the old code`);
    expect(out.stdout).toContain("publish: new tests: proved on commit ");
    expect(pushedUnits(env)).toHaveLength(1);
    expect(record(env).newTests.result).toBe("proved");
    expect(readFileSync(join(env.repo, "src/value.txt"), "utf8")).toBe("bad\n");
    expect(existsSync(marker(env))).toBe(false);
  });

  it("counts a case that fails because its module does not exist on the old code, and lists it apart from the assertion failures", async () => {
    const env = envWith();
    change(env, { "src/feature.txt": "x\n", [NEW]: "needs module: src/feature.txt\ncase value: src/value.txt holds good\n" });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(out.stdout).toContain(`publish: new test "${NEW}": "module" fails with an error`);
    expect(out.stdout).toContain("0 case(s) fail on an assertion, 1 case(s) fail with an error, 1 case(s) pass on the old code");
    expect(out.stdout).not.toContain(`"module" fails on an assertion`);
    expect(record(env).newTests.runs[0]).toMatchObject({ file: NEW, assertion: [], error: ["module"] });
    expect(pushedUnits(env)).toHaveLength(1);
  });

  it("refuses a branch that adds or changes no test file and names the two ways out", async () => {
    const env = envWith();
    change(env, { "src/value.txt": "better\n" });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(1);
    expect(out.stderr).toContain("cstack publish: nothing was pushed, because this branch adds or changes no test file, so no test proves its change.");
    expect(out.stderr).toContain(WAYS_OUT);
    expect(env.runner.log()).toEqual([]);
    expect(pushedUnits(env)).toEqual([]);
    expect(record(env).newTests.result).toBe("no test file");
  });

  it("runs the old tests too when the new tests prove nothing, and prints both results before the refusal", async () => {
    const env = envWith();
    change(env, { [OLD]: "case keeps working: README.md holds start\n", "src/value.txt": "bad\n", [NEW]: "case true: README.md holds start\n" });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(1);
    expect(env.runner.log()).toEqual([NEW, OLD, OLD, OLD]);
    expect(out.stdout).toContain(`publish: new test "${NEW}": "true" passes on the old code`);
    expect(out.stdout).toContain("publish: old tests: failed on commit ");
    expect(out.stderr).toContain("so they prove no change.");
    expect(pushedUnits(env)).toEqual([]);
    expect(record(env).newTests.result).toBe("nothing fails");
    expect(record(env).oldTests.result).toBe("failed");
  });

  it("leaves a marker that cstack marker fix repairs when the files are not back after the check", async () => {
    const env = envWith();
    change(env, { "src/value.txt": "bad\n", [NEW]: "case value changed: src/value.txt holds bad\n" });
    commitPlan(env.repo, JSON.stringify({ version: 1, testCommands: { ...env.runner.commands, file: `echo changed >> src/value.txt && ${env.runner.commands.file}` } }), ".cstack/settings.json");
    const file = join(runFolder(env.repo, RUN_NAME), "publish.json");
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ pullRequest: "", pushes: [], oldTests: { time: "2026-01-01T00:00:00.000Z", commit: "abc", result: "passed", runs: [] } }));
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(out.stderr).toContain("These files do not match the branch after cstack put back the old code:");
    expect(record(env).oldTests).toBeUndefined();
    expect(out.stderr).toContain("src/value.txt");
    expect(out.stderr).toContain(
      `Put them back before anything else. Run \`cstack marker fix\`, which puts the files back and removes the marker ${marker(env)}. Until then, \`cstack publish\` refuses to run. Nothing was pushed.\n`,
    );
    expect(existsSync(marker(env))).toBe(true);
    expect(pushedUnits(env)).toEqual([]);
    expect(record(env).newTests.result).toBe("stopped");
  });

  it("keeps the plan file on the disk during the check, so cstack marker fix still finds the plan", async () => {
    const env = envWith();
    change(env, { "src/value.txt": "bad\n", [NEW]: "case value changed: src/value.txt holds bad\n" });
    commitPlan(env.repo, JSON.stringify({ version: 1, testCommands: { ...env.runner.commands, file: `echo changed >> src/value.txt && ${env.runner.commands.file}` } }), ".cstack/settings.json");
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(existsSync(join(env.repo, PLAN_PATH))).toBe(true);
    const { markerFix } = await import("../src/commands/marker-fix.js");
    const { out, io } = collect();
    expect(await markerFix(["--run", RUN_NAME], io, env.repo, 200)).toBe(0);
    expect(out.stderr).toBe("");
    expect(existsSync(marker(env))).toBe(false);
    expect(readFileSync(join(env.repo, "src/value.txt"), "utf8")).toBe("bad\n");
    expect(existsSync(join(env.repo, PLAN_PATH))).toBe(true);
    expect(git(env.repo, "status", "--porcelain", "--untracked-files=no").trim()).toBe("");
  });

  it("runs the test files without a patch when the branch changes only test files and the plan file", async () => {
    const env = envWith();
    change(env, { [NEW]: "case value changed: src/value.txt holds good\n" });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(env.runner.log()).toContain(NEW);
    expect(out.stderr).not.toContain("git cannot put back the old code");
    expect(existsSync(join(env.repo, PLAN_PATH))).toBe(true);
    expect(existsSync(marker(env))).toBe(false);
    expect(record(env).newTests.result).toBe("nothing fails");
    expect(code).toBe(1);
  });

  const LINE = "No new behaviour: the change only moves code";
  const withLine = (text: string) => text.replace(/^(## Implementation units\n)/m, `$1\n${LINE}\n`);

  it("skips the check when the plan has the line No new behaviour, and gives its reason in the summary", async () => {
    const env = makePublishEnv({ onMain, plan: withLine });
    commitPlan(env.repo, JSON.stringify({ version: 1, testCommands: env.runner.commands }), ".cstack/settings.json");
    env.scenario(scenario);
    change(env, { "src/value.txt": "bad\n", [NEW]: "case value changed: src/value.txt holds bad\n" });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(env.runner.log()).not.toContain(NEW);
    expect(out.stdout).toContain("publish: new tests: no new behaviour on commit ");
    expect(out.stdout).toContain(": the change only moves code");
    expect(out.stdout).not.toContain("was added after the approval of the plan");
    expect(pushedUnits(env)).toHaveLength(1);
    expect(record(env).newTests.result).toBe("no new behaviour");
    expect(record(env).newTests.late).toBe(false);
    expect(env.bodies()[0]).toContain("This check did not run, because the plan says that this ticket adds no new behaviour: the change only moves code");
    expect(env.bodies()[0]).not.toContain("was added after the approval of the plan");
  });

  it("says that the line was added after the approval of the plan when the approved plan did not hold it", async () => {
    const env = envWith();
    commitPlan(env.repo, withLine(readFileSync(join(env.repo, PLAN_PATH), "utf8")), PLAN_PATH);
    change(env, { "src/value.txt": "bad\n" });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(out.stdout).toContain("publish: new tests: no new behaviour on commit ");
    expect(out.stdout).toContain(": the change only moves code");
    expect(out.stdout).toContain("publish: new tests: the line No new behaviour was added after the approval of the plan");
    expect(pushedUnits(env)).toHaveLength(1);
    expect(record(env).newTests.late).toBe(true);
    expect(env.bodies()[0]).toContain("adds no new behaviour: the change only moves code");
    expect(env.bodies()[0]).toContain("The line `No new behaviour:` was added after the approval of the plan.");
  });

  it("does not run the check when the settings have no testCommands, says so, and pushes", async () => {
    const env = envWith(false);
    change(env, { "src/value.txt": "better\n" });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(out.stdout).toContain("publish: new tests: not run on commit ");
    expect(out.stdout).toContain("because .cstack/settings.json has no testCommands");
    expect(pushedUnits(env)).toHaveLength(1);
    expect(record(env).newTests.result).toBe("not run");
  });
});

describe("cstack publish updates the section of the checks at every push", () => {
  const LINK = "https://github.com/o/r/pull/7";
  const GITLAB_LINK = "https://gitlab.example.org/group/sub/r/-/merge_requests/12";
  const GITLAB_REPO = "https://gitlab.example.org/group/sub/r";
  const START = "<!-- cstack: checks at the push -->";
  const END = "<!-- cstack: end of the checks at the push -->";
  const HAND = `Intro written by hand.\n\n${START}\nstale text\n${END}\n\nFooter written by hand.\n`;
  const count = (text: string, part: string) => text.split(part).length - 1;
  const pushedUnits = (env: PublishEnv) => env.pushes().filter((p) => p.startsWith("refs/heads/gambitl/units"));
  const calls = (env: PublishEnv, program: string, sub: string) => env.calls().filter((c) => c.program === program && c.args.slice(0, 2).join(" ") === sub);
  const gitlabEnv = (answers: Record<string, Answer | Answer[]>) => {
    const env = makePublishEnv();
    git(env.repo, "config", "remote.origin.url", "https://gitlab.example.org/group/sub/r.git");
    git(env.repo, "config", `url.${env.bare}.insteadOf`, "https://gitlab.example.org/group/sub/r.git");
    env.scenario({
      "gh auth status": { code: 1 },
      "glab auth status": { code: 0 },
      "glab mr list": { stdout: JSON.stringify([{ web_url: GITLAB_LINK, source_project_id: 1, target_project_id: 1 }]) },
      "glab ci get": { stdout: JSON.stringify({ sha: git(env.repo, "rev-parse", "HEAD"), status: "success", web_url: "https://gitlab.example.org/p/1", jobs: [] }) },
      ...answers,
    });
    return env;
  };

  it("adds the section of the checks to the body of a new pull request", async () => {
    const env = makePublishEnv();
    env.scenario({ "gh pr create": { stdout: `${LINK}\n` } });
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    const plan = readPlan(readFileSync(join(env.repo, PLAN_PATH), "utf8"));
    const body = env.bodies()[0];
    expect(body.startsWith(`${plan.pullRequest!.body}\n\n${START}\n## Checks at the push\n`)).toBe(true);
    // The line about the integration and end-to-end tests is inside the section, before its closing marker.
    expect(body.endsWith(`\n\n${NO_E2E_LINE}\n${END}`)).toBe(true);
    expect(count(body, START)).toBe(1);
  });

  it("replaces the section of an existing pull request on GitHub at the next push and keeps the rest of its body", async () => {
    const env = makePublishEnv();
    env.scenario({
      "gh pr list": { stdout: JSON.stringify([{ url: LINK, headRefOid: "x", isCrossRepository: false }]) },
      [`gh pr view ${LINK} --repo github.com/o/r --json body`]: { stdout: JSON.stringify({ body: HAND }) },
      "gh pr edit": { stdout: `${LINK}\n` },
    });
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    const edits = calls(env, "gh", "pr edit");
    expect(edits).toHaveLength(1);
    expect(edits[0].args.slice(0, 5)).toEqual(["pr", "edit", LINK, "--repo", "github.com/o/r"]);
    expect(edits[0].args[5]).toBe("--body-file");
    const body = env.bodies()[0];
    expect(body.startsWith("Intro written by hand.\n\n")).toBe(true);
    expect(body.endsWith("\n\nFooter written by hand.\n")).toBe(true);
    expect(body).toContain("## Checks at the push");
    expect(body).not.toContain("stale text");
    expect(count(body, START)).toBe(1);
    expect(calls(env, "gh", "pr create")).toHaveLength(0);
  });

  it("replaces the section of an existing merge request on GitLab at the next push and keeps the rest of its description", async () => {
    const env = gitlabEnv({
      [`glab mr view 12 -R ${GITLAB_REPO} --output json`]: { stdout: JSON.stringify({ description: HAND }) },
      "glab mr update": { stdout: `${GITLAB_LINK}\n` },
    });
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    const updates = calls(env, "glab", "mr update");
    expect(updates).toHaveLength(1);
    expect(updates[0].args.slice(0, 5)).toEqual(["mr", "update", "12", "-R", GITLAB_REPO]);
    expect(updates[0].args[5]).toBe("--description-file");
    expect(updates[0].args[7]).toBe("--yes");
    const body = env.bodies()[0];
    expect(body.startsWith("Intro written by hand.\n\n")).toBe(true);
    expect(body.endsWith("\n\nFooter written by hand.\n")).toBe(true);
    expect(body).toContain("## Checks at the push");
    expect(body).not.toContain("stale text");
    expect(count(body, START)).toBe(1);
  });

  it("rewrites the line of the integration tests with the section when the pull request already exists", async () => {
    const env = makePublishEnv();
    env.scenario({
      "gh pr list": { stdout: JSON.stringify([{ url: LINK, headRefOid: "x", isCrossRepository: false }]) },
      [`gh pr view ${LINK} --repo github.com/o/r --json body`]: { stdout: JSON.stringify({ body: `Intro.\n\n${START}\nstale text\nThe old integration line.\n${END}\n\nFooter.\n` }) },
      "gh pr edit": { stdout: `${LINK}\n` },
    });
    mkdirSync(join(env.repo, "test"), { recursive: true });
    writeFileSync(join(env.repo, "src/feature.txt"), "x\n");
    writeFileSync(join(env.repo, "test/proves.test.ts"), "needs feature: src/feature.txt\n");
    git(env.repo, "add", "src/feature.txt", "test/proves.test.ts");
    git(env.repo, "commit", "-m", "chore: change");
    commitPlan(env.repo, JSON.stringify({ version: 1, testCommands: { ...env.runner.commands, all: "true", endToEnd: "true" } }), ".cstack/settings.json");
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    const body = env.bodies()[0];
    const short = git(env.repo, "rev-parse", "HEAD").slice(0, 7);
    expect(body).toContain(`passed on commit \`${short}\` before the push.\n${END}\n\nFooter.`);
    expect(body).not.toContain("The old integration line.");
    expect(count(body, "The integration and end-to-end tests of")).toBe(1);
  });

  it("keeps the push and exits with 5 when the edit of the body fails, and says that the section is out of date", async () => {
    const env = makePublishEnv();
    env.scenario({
      "gh pr list": { stdout: JSON.stringify([{ url: LINK, headRefOid: "x", isCrossRepository: false }]) },
      [`gh pr view ${LINK} --repo github.com/o/r --json body`]: { stdout: JSON.stringify({ body: HAND }) },
      "gh pr edit": { code: 1, stderr: "edit boom\n" },
    });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(pushedUnits(env)).toHaveLength(1);
    expect(out.stderr).toContain("cstack publish: the section of the checks in the pull request is out of date, because gh pr edit failed: edit boom.");
    expect(out.stderr).toContain("The next cstack publish updates it.");
  });
});

describe("cstack publish --checks-only", () => {
  const NEW = "test/new.test.ts";
  const OLD = "test/old.test.ts";
  const envWith = () => {
    const env = makePublishEnv({ onMain: { [OLD]: "case keeps working: src/value.txt holds good\n", "src/value.txt": "good\n" } });
    commitPlan(env.repo, JSON.stringify({ version: 1, testCommands: env.runner.commands }), ".cstack/settings.json");
    return env;
  };
  const change = (env: PublishEnv, files: Record<string, string>) => {
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(join(env.repo, file, ".."), { recursive: true });
      writeFileSync(join(env.repo, file), text);
    }
    git(env.repo, "add", ...Object.keys(files));
    git(env.repo, "commit", "-m", "chore: change");
  };
  const record = (env: PublishEnv) => JSON.parse(readFileSync(join(runFolder(env.repo, RUN_NAME), "publish.json"), "utf8"));
  const noForgeCalls = (env: PublishEnv) => env.calls().filter((c) => c.program === "gh" || c.program === "glab");

  it("runs both checks, prints their lines and stops, without a forge call and without a push", async () => {
    const env = envWith();
    change(env, { "src/value.txt": "bad\n", [NEW]: "case value changed: src/value.txt holds bad\n" });
    const { code, out } = await run(env, ["--checks-only"]);
    expect(code).toBe(0);
    expect(env.runner.log()).toContain(NEW);
    expect(out.stdout).toContain(`publish: new test "${NEW}": "value changed" fails on an assertion`);
    expect(out.stdout).toContain("publish: new tests: proved on commit ");
    expect(out.stdout).toContain("publish: old tests: ");
    expect(out.stdout).toContain("cstack publish: the checks are done. Nothing was pushed, because of --checks-only.");
    expect(record(env).newTests.result).toBe("proved");
    expect(record(env).oldTests.result).toBe("nothing to check");
    expect(env.pushes()).toEqual([]);
    expect(noForgeCalls(env)).toEqual([]);
  });

  it("refuses with exit code 1, without a forge call, when the new tests prove nothing", async () => {
    const env = envWith();
    change(env, { "src/value.txt": "better\n", [NEW]: "case true: README.md holds start\n" });
    const { code, out } = await run(env, ["--checks-only"]);
    expect(code).toBe(1);
    expect(out.stdout).toContain(`publish: new test "${NEW}": "true" passes on the old code`);
    expect(out.stderr).toContain("so they prove no change.");
    expect(out.stdout).not.toContain("the checks are done");
    expect(env.pushes()).toEqual([]);
    expect(noForgeCalls(env)).toEqual([]);
  });

  it("runs the checks when no forge client is logged in", async () => {
    const env = envWith();
    env.scenario({ "gh auth status": { code: 1 }, "glab auth status": { code: 1 } });
    change(env, { "src/value.txt": "bad\n", [NEW]: "case value changed: src/value.txt holds bad\n" });
    const { code, out } = await run(env, ["--checks-only"]);
    expect(code).toBe(0);
    expect(out.stdout).toContain("publish: new tests: proved on commit ");
    expect(out.stderr).not.toContain("nothing was pushed.\n");
    expect(noForgeCalls(env)).toEqual([]);
  });

  it("exits with 2 for --plan, which this command no longer takes", async () => {
    const env = envWith();
    const { io } = collect();
    expect(await publish(["--plan", PLAN_PATH], io, env.deps)).toBe(2);
  });

  it("prints the usage line of the manifest for an unknown flag", async () => {
    const env = envWith();
    const { code, out } = await run(env, ["--checks-only", "--nope"]);
    expect(code).toBe(2);
    const { COMMANDS: MANIFEST } = await import("../src/manifest.js");
    const entry = MANIFEST.find((c) => c.usage.startsWith("cstack publish"))!;
    expect(entry.usage).toContain("[--checks-only]");
    expect(out.stderr).toContain(`Usage: ${entry.usage}`);
  });
});

describe("cstack publish exits with 5 when git fails after the integration and end-to-end tests", () => {
  const branchRef = "refs/heads/gambitl/units";
  const all = (o: { stdout: string; stderr: string }) => o.stdout + o.stderr;
  // The branch adds a new test that fails on the old code, so that the check of the new tests lets the push go.
  const withEndToEnd = (env: PublishEnv, endToEnd: string) => {
    mkdirSync(join(env.repo, "test"), { recursive: true });
    writeFileSync(join(env.repo, "src/feature.txt"), "x\n");
    writeFileSync(join(env.repo, "test/proves.test.ts"), "needs feature: src/feature.txt\n");
    git(env.repo, "add", "src/feature.txt", "test/proves.test.ts");
    git(env.repo, "commit", "-m", "chore: change");
    commitPlan(env.repo, JSON.stringify({ version: 1, testCommands: { ...env.runner.commands, all: "true", endToEnd } }), ".cstack/settings.json");
  };

  it("exits with 5 when git cannot list the tracked files after testCommands.endToEnd, and pushes nothing", async () => {
    const env = makePublishEnv();
    env.scenario({ "gh pr create": { stdout: "https://github.com/o/r/pull/7\n" } });
    withEndToEnd(env, "touch e2e-ran && echo broken > .git/index");
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(existsSync(join(env.repo, "e2e-ran"))).toBe(true);
    expect(out.stderr).toContain("cstack publish: git could not list the tracked files that the integration and end-to-end tests changed, so nothing was pushed.");
    expect(env.pushes().filter((p) => p.startsWith(branchRef))).toEqual([]);
    expect(env.calls().filter((c) => c.program === "gh" && c.args.slice(0, 2).join(" ") === "pr create")).toEqual([]);
  });

  it("exits with 5 with --checks-only when git cannot read HEAD after testCommands.endToEnd, and does not say that the checks are done", async () => {
    const env = makePublishEnv();
    withEndToEnd(env, "echo 'ref: refs/heads/missing' > .git/HEAD");
    const { code, out } = await run(env, ["--checks-only"]);
    expect(code).toBe(5);
    expect(out.stderr).toContain("cstack publish: git could not read HEAD after the integration and end-to-end tests, so nothing was pushed.");
    expect(all(out)).not.toContain("the checks are done");
    expect(env.pushes()).toEqual([]);
    expect(env.calls().filter((c) => c.program === "gh" || c.program === "glab")).toEqual([]);
  });

  it("names a git command after the integration and end-to-end tests among the examples of code 5 in the manifest", async () => {
    const { COMMANDS } = await import("../src/manifest.js");
    const entry = COMMANDS.find((c) => c.usage.startsWith("cstack publish"))!;
    expect(entry.exitCodes[5]).toContain("a git command after the integration and end-to-end tests");
    expect(entry.exitCodes[5]).toContain("A tool that cstack ran failed");
  });
});

describe("cstack publish exits with 5 when git cannot read HEAD", () => {
  const LINK = "https://github.com/o/r/pull/7";
  const branchRef = "refs/heads/gambitl/units";
  const scenario = { "gh pr create": { stdout: `${LINK}\n` } };
  const all = (o: { stdout: string; stderr: string }) => o.stdout + o.stderr;
  const settings = (env: PublishEnv, value: object) => commitPlan(env.repo, JSON.stringify({ version: 1, ...value }), ".cstack/settings.json");
  const moveMain = (env: PublishEnv) => {
    git(env.repo, "checkout", "-q", "main");
    commitFiles(env.repo, ["main.txt"]);
    git(env.repo, "push", "-q", "origin", "main");
    git(env.repo, "checkout", "-q", "gambitl/units");
  };
  const branchPushes = (env: PublishEnv) => env.pushes().filter((p) => p.startsWith(branchRef));
  const BREAK = "echo 'ref: refs/heads/missing' > .git/HEAD";

  it("exits with 5 when git cannot read HEAD before the integration and end-to-end tests, and pushes nothing", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    settings(env, { testCommands: { ...env.runner.commands, all: `touch all-ran && ${BREAK}`, endToEnd: "touch e2e-ran" } });
    moveMain(env);
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(existsSync(join(env.repo, "all-ran"))).toBe(true);
    expect(existsSync(join(env.repo, "e2e-ran"))).toBe(false);
    expect(out.stderr).toContain("cstack publish: git could not read HEAD before the integration and end-to-end tests, so nothing was pushed.");
    expect(branchPushes(env)).toEqual([]);
    expect(env.calls().filter((c) => c.program === "gh" && c.args.slice(0, 2).join(" ") === "pr create")).toEqual([]);
  });

  it("exits with 5 with --checks-only when git cannot read HEAD before the integration and end-to-end tests, and runs neither check", async () => {
    const env = makePublishEnv();
    const real = execFileSync("sh", ["-c", "command -v git"], { env: process.env, encoding: "utf8" }).trim();
    const fakes = mkdtempSync(join(tmpdir(), "cstack-fake-git-"));
    writeFileSync(
      join(fakes, "git"),
      `#!/bin/sh\nif [ "$#" = 3 ] && [ "$1" = rev-parse ] && [ "$2" = --verify ] && [ "$3" = HEAD ]; then\n  echo "fatal: the fake git cannot read HEAD" >&2\n  exit 128\nfi\nexec '${real}' "$@"\n`,
    );
    chmodSync(join(fakes, "git"), 0o755);
    env.deps.env.PATH = `${fakes}:${env.deps.env.PATH ?? ""}`;
    settings(env, { testCommands: { ...env.runner.commands, all: "true", endToEnd: "touch e2e-ran" } });
    const { code, out } = await run(env, ["--checks-only"]);
    expect(code).toBe(5);
    expect(out.stderr).toContain("cstack publish: git could not read HEAD before the integration and end-to-end tests, so nothing was pushed.");
    expect(existsSync(join(env.repo, "e2e-ran"))).toBe(false);
    expect(env.runner.log()).toEqual([]);
    expect(all(out)).not.toContain("the checks are done");
    expect(env.pushes()).toEqual([]);
    expect(env.calls().filter((c) => c.program === "gh" || c.program === "glab")).toEqual([]);
  });

  it("exits with 5 when git cannot read HEAD after the push, says that the push is done, and does not wait for the checks", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    appendFileSync(join(env.bare, "hooks", "post-receive"), `printf 'ref: refs/heads/missing\\n' > '${join(env.repo, ".git", "HEAD")}'\n`);
    const { code, out } = await run(env, ["--grace", "0", "--timeout", "1", "--poll", "30"]);
    expect(code).toBe(5);
    expect(branchPushes(env)).toHaveLength(1);
    expect(out.stderr).toContain("cstack publish: git could not read HEAD after the push, so cstack publish did not wait for the checks. The push is done and the pull request is open.");
    expect(env.calls().filter((c) => c.program === "gh" && ["pr checks", "pr view"].includes(c.args.slice(0, 2).join(" ")))).toEqual([]);
  });

  it("exits with 1 when the tests fail with a working git, then with 5 when git cannot read HEAD after them, names both problems and keeps the test marker", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    settings(env, { testCommands: { all: `echo boom-line; test -f break-head && ${BREAK}; exit 1` } });
    moveMain(env);
    const first = await run(env, ["--grace", "0"]);
    expect(first.code).toBe(1);
    expect(first.out.stderr).toContain("The tests failed. Nothing was pushed.");
    expect(first.out.stderr).toContain("boom-line");
    writeFileSync(join(env.repo, "break-head"), "x\n");
    const second = await run(env, ["--grace", "0"]);
    expect(second.code).toBe(5);
    expect(second.out.stderr).toContain("cstack publish: The tests failed. Then git could not read HEAD, so nothing was pushed.");
    expect(second.out.stderr).toContain("boom-line");
    const file = join(runFolder(env.repo, RUN_NAME), "publish-tests.json");
    expect(existsSync(file)).toBe(true);
    expect(JSON.parse(readFileSync(file, "utf8")).commit).toBe("");
    expect(branchPushes(env)).toEqual([]);
  });

  it("names a git command that reads HEAD and a waiting comment among the causes of code 5 in the manifest", async () => {
    const { COMMANDS } = await import("../src/manifest.js");
    const entry = COMMANDS.find((c) => c.usage.startsWith("cstack publish"))!;
    expect(entry.exitCodes[5]).toContain("It can be a push, a forge call, a git command that reads `HEAD` or updates the branch, a git command of a check, or a git command after the integration and end-to-end tests.");
    expect(entry.exitCodes[5]).toContain("After a push, it can also be a section of the checks in the pull request that could not be updated, or a waiting comment that could not be posted.");
  });
});

describe("cstack publish exits with 5 when git cannot read HEAD in the push or the update of the branch", () => {
  const LINK = "https://github.com/o/r/pull/7";
  const branchRef = "refs/heads/gambitl/units";
  const scenario = { "gh pr create": { stdout: `${LINK}\n` } };
  const realGit = () => execFileSync("sh", ["-c", "command -v git"], { env: process.env, encoding: "utf8" }).trim();
  const branchPushes = (env: PublishEnv) => env.pushes().filter((p) => p.startsWith(branchRef));
  const creates = (env: PublishEnv) => env.calls().filter((c) => c.program === "gh" && c.args.slice(0, 2).join(" ") === "pr create");
  const IS_HEAD_READ = `[ "$#" = 3 ] && [ "$1" = rev-parse ] && [ "$2" = --verify ] && [ "$3" = HEAD ]`;
  const install = (env: PublishEnv, script: string) => {
    const fakes = mkdtempSync(join(tmpdir(), "cstack-fake-git-"));
    writeFileSync(join(fakes, "git"), `#!/bin/sh\n${script}\nexec '${realGit()}' "$@"\n`);
    chmodSync(join(fakes, "git"), 0o755);
    env.deps.env.PATH = `${fakes}:${env.deps.env.PATH ?? ""}`;
    return fakes;
  };
  // The second read of HEAD in a call breaks HEAD in the repository, so the read of the push fails.
  const installBreakAtSecondRead = (env: PublishEnv) => {
    const fakes = mkdtempSync(join(tmpdir(), "cstack-fake-git-"));
    writeFileSync(join(fakes, "reads"), "0\n");
    writeFileSync(
      join(fakes, "git"),
      `#!/bin/sh\nif ${IS_HEAD_READ}; then\n  n=$(cat '${fakes}/reads'); n=$((n + 1)); echo $n > '${fakes}/reads'\n  if [ $n = 2 ]; then printf 'ref: refs/heads/missing\\n' > '${join(env.repo, ".git", "HEAD")}'; fi\nfi\nexec '${realGit()}' "$@"\n`,
    );
    chmodSync(join(fakes, "git"), 0o755);
    env.deps.env.PATH = `${fakes}:${env.deps.env.PATH ?? ""}`;
    return fakes;
  };
  const commitText = (env: PublishEnv, text: string) => {
    writeFileSync(join(env.repo, "conflict.txt"), `${text}\n`);
    git(env.repo, "add", "conflict.txt");
    git(env.repo, "commit", "-q", "-m", `chore: ${text}`);
  };
  const failEveryRead = (env: PublishEnv) =>
    install(env, `if ${IS_HEAD_READ}; then\n  echo "fatal: the fake git cannot read HEAD" >&2\n  exit 128\nfi`);

  it("exits with 5 when the branch is on origin and git cannot read HEAD before the push, and pushes nothing", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    git(env.repo, "push", "-q", "origin", `HEAD~1:${branchRef}`);
    const before = env.pushes().length;
    installBreakAtSecondRead(env);
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(out.stderr).toContain("cstack publish: git could not read HEAD before the push, so nothing was pushed.");
    expect(out.stderr).not.toContain("has a commit that your local branch does not have");
    expect(env.pushes()).toHaveLength(before);
    expect(creates(env)).toEqual([]);
  });

  it("exits with 5 when git cannot read HEAD before the update of the branch, pushes nothing and leaves the branch as it was", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    git(env.repo, "checkout", "-q", "main");
    commitFiles(env.repo, ["main.txt"]);
    git(env.repo, "push", "-q", "origin", "main");
    git(env.repo, "checkout", "-q", "gambitl/units");
    const saved = git(env.repo, "rev-parse", "HEAD");
    failEveryRead(env);
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(out.stderr).toContain("cstack publish: git could not read HEAD before the update onto main, so nothing was pushed and the branch did not change.");
    expect(git(env.repo, "rev-parse", "HEAD")).toBe(saved);
    expect(branchPushes(env)).toEqual([]);
  });

  it("exits with 5 when the update has a conflict and git then cannot read HEAD after the abort, names the conflicting file and pushes nothing", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    git(env.repo, "checkout", "-q", "main");
    commitText(env, "main");
    git(env.repo, "push", "-q", "origin", "main");
    git(env.repo, "checkout", "-q", "gambitl/units");
    commitText(env, "branch");
    const fakes = mkdtempSync(join(tmpdir(), "cstack-fake-git-"));
    writeFileSync(
      join(fakes, "git"),
      `#!/bin/sh\nif ${IS_HEAD_READ} && [ -f '${fakes}/aborted' ]; then\n  echo "fatal: the fake git cannot read HEAD" >&2\n  exit 128\nfi\nif [ "$2" = --abort ]; then\n  '${realGit()}' "$@"; c=$?\n  touch '${fakes}/aborted'\n  exit $c\nfi\nexec '${realGit()}' "$@"\n`,
    );
    chmodSync(join(fakes, "git"), 0o755);
    env.deps.env.PATH = `${fakes}:${env.deps.env.PATH ?? ""}`;
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(out.stderr).toContain("has a conflict in: conflict.txt. Nothing was pushed. Then git could not read HEAD after the abort, so cstack cannot say whether the branch is as it was.");
    expect(out.stderr).not.toContain("could not be put back");
    expect(branchPushes(env)).toEqual([]);
  });

  it("refuses with 1 when origin really has a commit that the local branch lacks, then exits with 5 when git cannot read HEAD before the push", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    git(env.repo, "checkout", "-q", "-b", "other", "main");
    commitFiles(env.repo, ["other.txt"]);
    git(env.repo, "push", "-q", "origin", `other:${branchRef}`);
    git(env.repo, "checkout", "-q", "gambitl/units");
    const before = env.pushes().length;
    const first = await run(env, ["--grace", "0"]);
    expect(first.code).toBe(1);
    expect(first.out.stderr).toContain("never forces a push");
    expect(first.out.stderr).toContain("has a commit that your local branch does not have");
    installBreakAtSecondRead(env);
    const second = await run(env, ["--grace", "0"]);
    expect(second.code).toBe(5);
    expect(second.out.stderr).toContain("cstack publish: git could not read HEAD before the push, so nothing was pushed.");
    expect(env.pushes()).toHaveLength(before);
  });

  const FAIL_MERGE_BASE = `if [ "$1" = merge-base ] && [ "$2" = --is-ancestor ]; then echo "fatal: the fake git cannot run merge-base" >&2; exit 128; fi`;

  it("exits with 5 when git fails on merge-base before the push, shows the error of git and pushes nothing", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    git(env.repo, "push", "-q", "origin", `HEAD~1:${branchRef}`);
    const before = env.pushes().length;
    install(env, FAIL_MERGE_BASE);
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(out.stderr).toContain("cstack publish: git could not check whether the branch gambitl/units on origin is part of your local branch, so nothing was pushed.");
    expect(out.stderr).toContain("fatal: the fake git cannot run merge-base");
    expect(out.stderr).not.toContain("has a commit that your local branch does not have");
    expect(env.pushes()).toHaveLength(before);
    expect(creates(env)).toEqual([]);
  });

  it("exits with 5 when git fails on merge-base during the update of the branch and leaves the branch as it was", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    git(env.repo, "checkout", "-q", "main");
    commitFiles(env.repo, ["main.txt"]);
    git(env.repo, "push", "-q", "origin", "main");
    git(env.repo, "checkout", "-q", "gambitl/units");
    const saved = git(env.repo, "rev-parse", "HEAD");
    install(env, FAIL_MERGE_BASE);
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(out.stderr).toContain("cstack publish: git could not check whether main is part of your branch before the update, so nothing was pushed and the branch did not change.");
    expect(out.stderr).toContain("fatal: the fake git cannot run merge-base");
    expect(git(env.repo, "rev-parse", "HEAD")).toBe(saved);
    expect(branchPushes(env)).toEqual([]);
  });
});

describe("cstack publish stops a git apply that does not end", () => {
  const LINK = "https://github.com/o/r/pull/7";
  const NEW = "test/new.test.ts";
  const onMain = {
    "test/old.test.ts": "case keeps working: src/value.txt holds good\n",
    "src/value.txt": "good\n",
  };
  const envWith = () => {
    const env = makePublishEnv({ onMain });
    commitPlan(env.repo, JSON.stringify({ version: 1, testCommands: env.runner.commands }), ".cstack/settings.json");
    env.scenario({ "gh pr create": { stdout: `${LINK}\n` } });
    for (const [file, text] of Object.entries({ "src/value.txt": "bad\n", [NEW]: "case value changed: src/value.txt holds bad\n" })) {
      mkdirSync(join(env.repo, file, ".."), { recursive: true });
      writeFileSync(join(env.repo, file), text);
    }
    git(env.repo, "add", "src/value.txt", NEW);
    git(env.repo, "commit", "-m", "chore: change");
    return env;
  };
  const marker = (env: PublishEnv) => join(runFolder(env.repo, RUN_NAME), "publish-pending");
  const pushedUnits = (env: PublishEnv) => env.pushes().filter((p) => p.startsWith("refs/heads/gambitl/units"));
  // Puts a fake git first in PATH, because the checks start git with the environment of the process.
  const publishWithFakeGit = async (env: PublishEnv, second: string) => {
    const dir = mkdtempSync(join(tmpdir(), "fakegit-"));
    const real = execFileSync("/bin/sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
    writeFileSync(join(dir, "git"), `#!/bin/sh\nif [ "$1" = apply ] && [ "$2" = ${second} ]; then exec sleep 20; fi\nexec '${real}' "$@"\n`, { mode: 0o755 });
    vi.stubEnv("PATH", `${dir}:${process.env.PATH ?? ""}`);
    try {
      const { out, io } = collect();
      const started = Date.now();
      const code = await publish(["--run", RUN_NAME, "--grace", "0"], io, { ...env.deps, gitTimeoutMs: 500 });
      return { code, out, seconds: (Date.now() - started) / 1000 };
    } finally {
      vi.unstubAllEnvs();
      rmSync(dir, { recursive: true, force: true });
    }
  };

  it("exits with 5 within the time limit when git apply --check does not end, names the command and leaves the files of the branch as they were", async () => {
    const env = envWith();
    const { code, out, seconds } = await publishWithFakeGit(env, "--check");
    expect(code).toBe(5);
    expect(out.stderr).toContain("cstack publish: `git apply --check` did not end within 0.5 seconds, so cstack stopped it. Every file is back. Nothing was pushed.");
    expect(seconds).toBeLessThan(15);
    expect(git(env.repo, "status", "--porcelain")).toBe("");
    expect(readFileSync(join(env.repo, "src/value.txt"), "utf8")).toBe("bad\n");
    expect(existsSync(marker(env))).toBe(false);
    expect(pushedUnits(env)).toEqual([]);
    expect(JSON.parse(readFileSync(join(runFolder(env.repo, RUN_NAME), "publish.json"), "utf8")).newTests.result).toBe("stopped");
  });

  it("exits with 5 and keeps the marker when git apply -R does not end", async () => {
    const env = envWith();
    const { code, out, seconds } = await publishWithFakeGit(env, "-R");
    expect(code).toBe(5);
    expect(out.stderr).toContain("cstack publish: `git apply -R` did not end within 0.5 seconds, so cstack stopped it.");
    expect(seconds).toBeLessThan(15);
    expect(existsSync(join(marker(env), "marker.json"))).toBe(true);
    expect(pushedUnits(env)).toEqual([]);
  });
});
