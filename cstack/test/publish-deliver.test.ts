import { describe, expect, it, vi } from "vitest";
import { next } from "../src/commands/next.js";
import { readState, type RunState } from "../src/run-state.js";
import { RUN_NAME, makePublishEnv, run, type PublishEnv } from "./helpers/publish-env.js";
import { collect, git } from "./helpers/repo.js";

// Every fake gh, glab and git call starts a process, so a full run needs more than the default 5 seconds.
vi.setConfig({ testTimeout: 30_000 });

const LINK = "https://github.com/o/r/pull/7";
const created = { "gh pr create": { stdout: `${LINK}\n` } };
const deliver = (env: PublishEnv) => readState(env.repo, RUN_NAME)?.phases.deliver;
const stateText = (env: PublishEnv) => JSON.stringify(readState(env.repo, RUN_NAME));

describe("cstack publish ends the deliver phase", () => {
  it("keeps the deliver phase open after --checks-only in a repository with a forge, and a push ends it", async () => {
    const env = makePublishEnv();
    const { code, out } = await run(env, ["--checks-only"]);
    expect(code).toBe(0);
    expect(out.stdout).toContain("The deliver phase stays open until `cstack publish` pushes the branch");
    expect(deliver(env)?.doneAt).toBeUndefined();
    env.scenario(created);
    expect((await run(env, ["--grace", "0"])).code).toBe(0);
    expect(deliver(env)?.doneAt).toMatch(/^2026-11-19T12:/);
  });

  it("writes the end after --checks-only when origin has no host, with the time of its clock", async () => {
    const env = makePublishEnv();
    git(env.repo, "config", "remote.origin.url", env.bare);
    const { code, out } = await run(env, ["--checks-only"]);
    expect(code).toBe(0);
    expect(out.stdout).not.toContain("stays open");
    expect(deliver(env)?.doneAt).toBe(new Date(env.clock.value).toISOString());
  });

  it("writes the end after --checks-only when origin is not set", async () => {
    const env = makePublishEnv();
    git(env.repo, "remote", "remove", "origin");
    const { code } = await run(env, ["--checks-only"]);
    expect(code).toBe(0);
    expect(deliver(env)?.doneAt).toBe(new Date(env.clock.value).toISOString());
  });

  it("writes the end after a push", async () => {
    const env = makePublishEnv();
    env.scenario(created);
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(deliver(env)?.doneAt).toMatch(/^2026-11-19T12:/);
  });

  it("keeps the first end when a second publish exits with 0", async () => {
    const env = makePublishEnv({
      state: (state): RunState => ({ ...state, phases: { ...state.phases, deliver: { doneAt: "2026-01-01T00:00:00.000Z" } } }),
    });
    const { code } = await run(env, ["--checks-only"]);
    expect(code).toBe(0);
    expect(deliver(env)?.doneAt).toBe("2026-01-01T00:00:00.000Z");
  });

  it("writes nothing in the run state when the publish is refused", async () => {
    const env = makePublishEnv({
      state: (state): RunState => ({ ...state, stops: [{ number: 1, time: "2026-12-01T10:00:00.000Z", topic: "architecture", question: "Which flag?" }] }),
    });
    const before = stateText(env);
    const { code } = await run(env, ["--checks-only"]);
    expect(code).toBe(1);
    expect(stateText(env)).toBe(before);
  });

  it("writes nothing in the run state when the checks of the forge fail", async () => {
    const env = makePublishEnv();
    const failed = [{ name: "lint", state: "FAIL", bucket: "fail", link: "https://ci.example/lint" }];
    env.scenario({ ...created, "gh pr checks": { stdout: JSON.stringify(failed), code: 0 } });
    const before = stateText(env);
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(6);
    expect(stateText(env)).toBe(before);
    expect(deliver(env)).toBeUndefined();
  });
});

describe("cstack next --done deliver", () => {
  it("is refused with exit 1 and a message that names cstack publish, and writes nothing", async () => {
    const env = makePublishEnv();
    const before = stateText(env);
    const { out, io } = collect();
    const code = await next(["--done", "deliver", "--run", RUN_NAME], io, { cwd: env.repo, packageRoot: env.repo });
    expect(code).toBe(1);
    expect(out.stderr).toContain(
      "The deliver phase ends when `cstack publish` exits with 0. Run `cstack publish --run <run>`, and do not close the phase by hand.",
    );
    expect(stateText(env)).toBe(before);
  });
});
