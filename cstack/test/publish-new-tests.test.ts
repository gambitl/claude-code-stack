import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { runFolder } from "../src/run-state.js";
import { publish } from "../src/commands/publish.js";
import { PLAN_PATH, RUN_NAME, makePublishEnv, run, type PublishEnv } from "./helpers/publish-env.js";
import { collect, commitPlan, git } from "./helpers/plan-repo.js";

// Every fake gh, glab and git call starts a process, so a full run needs more than the default 5 seconds.
vi.setConfig({ testTimeout: 30_000 });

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
