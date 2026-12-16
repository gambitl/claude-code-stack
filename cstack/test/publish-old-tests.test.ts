import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { runFolder } from "../src/run-state.js";
import { isTestFile } from "../src/test-files.js";
import { RUN_NAME, makePublishEnv, run, type PublishEnv } from "./helpers/publish-env.js";
import { commitPlan, git } from "./helpers/plan-repo.js";

// Every fake gh, glab and git call starts a process, so a full run needs more than the default 5 seconds.
vi.setConfig({ testTimeout: 30_000 });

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
