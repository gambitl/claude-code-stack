import { execFileSync } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { runFolder } from "../src/run-state.js";
import { RUN_NAME, COPY_NOTE, makePublishEnv, run, NO_E2E_LINE, expectToolFailedAction, type PublishEnv } from "./helpers/publish-env.js";
import { commitFiles, commitText, git } from "./helpers/repo.js";

// Every fake gh, glab and git call starts a process, so a full run needs more than the default 5 seconds.
vi.setConfig({ testTimeout: 30_000 });

const END_MARK = "<!-- cstack: end of the checks at the push -->";

describe("cstack publish brings the branch up to date and runs the tests", () => {
  const LINK = "https://github.com/o/r/pull/7";
  const branchRef = "refs/heads/gambitl/units";
  const scenario = { "gh pr create": { stdout: `${LINK}\n` } };
  const head = (env: PublishEnv) => git(env.repo, "rev-parse", "HEAD");
  const branchPushes = (env: PublishEnv) => env.pushes().filter((p) => p.startsWith(branchRef));
  const marker = (env: PublishEnv) => join(runFolder(env.repo, RUN_NAME), "publish-tests.json");
  const settings = (env: PublishEnv, value: object) => commitText(env.repo, JSON.stringify({ version: 1, ...value }), ".cstack/settings.json");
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
      expect(out.stderr).toContain(`\`git ${integration} origin/main\``);
      expect(out.stderr).toContain(`\`git ${integration} --continue\``);
      expect(out.stderr).toContain("testCommands.endToEnd");
      expect(out.stderr).toContain("`cstack report submit question --topic blocked --run 7`");
      expect(out.stderr).toContain("`cstack publish --run 7`");
      expect(out.stderr).toContain("do not guess");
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
    expect(out.stderr).toContain("Fix the code test-first on top of the target branch, in a new commit, then run `cstack publish --run 7` again.");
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
    commitText(env.repo, JSON.stringify({ version: 1, testCommands: { ...env.runner.commands, ...value.testCommands } }), ".cstack/settings.json");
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
    // The checks ran on the commit before the copy commit, and the push holds the copy commit.
    const short = git(env.repo, "rev-parse", "HEAD~1").slice(0, 7);
    const line = `The integration and end-to-end tests of \`testCommands.endToEnd\` passed on commit \`${short}\` before the push.`;
    expect(code).toBe(0);
    expect(existsSync(join(env.repo, "e2e-ran"))).toBe(true);
    expect(branchPushes(env)).toEqual([`${branchRef} ${head(env)}`]);
    expect(all(out)).toContain(`publish: integration and end-to-end tests: passed on commit ${short}`);
    expect(env.bodies()).toHaveLength(1);
    expect(env.bodies()[0].endsWith(`\n\n${line}\n\n${COPY_NOTE}\n${END_MARK}`)).toBe(true);
  });

  it("says in the output and in the body of the new pull request that the repository has no integration or end-to-end test", async () => {
    const env = makePublishEnv();
    env.scenario(scenario);
    settings(env, { testCommands: { all: "true" } });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(branchPushes(env)).toHaveLength(1);
    expect(all(out)).toContain("publish: integration and end-to-end tests: none, because .cstack/settings.json has no testCommands.endToEnd");
    expect(env.bodies()[0].endsWith(`\n\n${NO_E2E_LINE}\n\n${COPY_NOTE}\n${END_MARK}`)).toBe(true);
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
    commitText(env.repo, JSON.stringify({ version: 1, testCommands: { ...env.runner.commands, all: "true", endToEnd } }), ".cstack/settings.json");
  };

  it("exits with 5 when git cannot list the tracked files after testCommands.endToEnd, and pushes nothing", async () => {
    const env = makePublishEnv();
    env.scenario({ "gh pr create": { stdout: "https://github.com/o/r/pull/7\n" } });
    withEndToEnd(env, "touch e2e-ran && echo broken > .git/index");
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expectToolFailedAction(out.stderr);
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
    expectToolFailedAction(out.stderr);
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
  const settings = (env: PublishEnv, value: object) => commitText(env.repo, JSON.stringify({ version: 1, ...value }), ".cstack/settings.json");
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
    expectToolFailedAction(out.stderr);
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
    expectToolFailedAction(out.stderr);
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
    expectToolFailedAction(out.stderr);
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
    expectToolFailedAction(second.out.stderr);
    expect(second.out.stderr).toContain("cstack publish: The tests failed. Then git could not read HEAD, so nothing was pushed.");
    expect(second.out.stderr).toContain("boom-line");
    const file = join(runFolder(env.repo, RUN_NAME), "publish-tests.json");
    expect(existsSync(file)).toBe(true);
    expect(JSON.parse(readFileSync(file, "utf8")).commit).toBe("");
    expect(branchPushes(env)).toEqual([]);
  });

  it("names a git command that reads HEAD, a test file and a waiting comment among the causes of code 5 in the manifest", async () => {
    const { COMMANDS } = await import("../src/manifest.js");
    const entry = COMMANDS.find((c) => c.usage.startsWith("cstack publish"))!;
    expect(entry.exitCodes[5]).toContain("It can be a push, a forge call, a git command that reads `HEAD` or updates the branch, a git command of a check, or a git command after the integration and end-to-end tests.");
    expect(entry.exitCodes[5]).toContain("It can also be a test file that could not run in a check, or test files that are not back after a check.");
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
    expectToolFailedAction(out.stderr);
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
    expectToolFailedAction(out.stderr);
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
    expectToolFailedAction(out.stderr);
    expect(out.stderr).toContain("has a conflict in: conflict.txt. Nothing was pushed. Then git could not read HEAD after the abort, so cstack cannot say whether the branch is as it was.");
    expect(out.stderr).not.toContain("could not be put back");
    expect(branchPushes(env)).toEqual([]);
  });

  it("exits with 8 and tells the agent to tell the user when the abort leaves the branch on another commit", async () => {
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
      `#!/bin/sh\nif [ "$2" = --abort ]; then\n  '${realGit()}' "$@"; c=$?\n  '${realGit()}' reset -q --hard origin/main\n  exit $c\nfi\nexec '${realGit()}' "$@"\n`,
    );
    chmodSync(join(fakes, "git"), 0o755);
    env.deps.env.PATH = `${fakes}:${env.deps.env.PATH ?? ""}`;
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(8);
    expect(out.stderr).toContain("The branch could not be put back on");
    expect(out.stderr).toContain("Do not resolve the conflicting files.");
    expect(out.stderr).toContain("tell the user that the branch is no longer on that commit");
    expect(out.stderr).not.toContain("--continue");
    expect(out.stderr).not.toContain("cstack publish --run 7");
    expect(branchPushes(env)).toEqual([]);
  });

  it("exits with 5 and only tells the agent to tell the user when the update fails without a conflict and the abort leaves the branch on another commit", async () => {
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
      `#!/bin/sh\nif [ "$1" = rebase ] && [ "$2" = --end-of-options ]; then\n  echo "fatal: the fake git cannot rebase" >&2\n  exit 1\nfi\nif [ "$2" = --abort ]; then\n  '${realGit()}' reset -q --hard origin/main\n  exit 0\nfi\nexec '${realGit()}' "$@"\n`,
    );
    chmodSync(join(fakes, "git"), 0o755);
    env.deps.env.PATH = `${fakes}:${env.deps.env.PATH ?? ""}`;
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(out.stderr).toContain("failed: fatal: the fake git cannot rebase The branch could not be put back on");
    expect(out.stderr).toContain("Run `git status`, and tell the user that the branch is no longer on that commit.");
    expect(out.stderr).not.toContain("conflicting files");
    expect(out.stderr).not.toContain("cstack publish --run 7");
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
    expect(first.out.stderr).toContain("Run `git rebase origin/gambitl/units` to bring the remote commits into your branch, then run `cstack publish --run 7` again.");
    installBreakAtSecondRead(env);
    const second = await run(env, ["--grace", "0"]);
    expect(second.code).toBe(5);
    expectToolFailedAction(second.out.stderr);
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
    expectToolFailedAction(out.stderr);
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
    expectToolFailedAction(out.stderr);
    expect(out.stderr).toContain("cstack publish: git could not check whether main is part of your branch before the update, so nothing was pushed and the branch did not change.");
    expect(out.stderr).toContain("fatal: the fake git cannot run merge-base");
    expect(git(env.repo, "rev-parse", "HEAD")).toBe(saved);
    expect(branchPushes(env)).toEqual([]);
  });
});
