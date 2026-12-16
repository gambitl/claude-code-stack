import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { publish } from "../src/commands/publish.js";
import { PLAN_PATH, RUN_NAME, makePublishEnv, type PublishEnv } from "./helpers/publish-env.js";
import { collect, commitFiles, commitPlan, git } from "./helpers/plan-repo.js";

// Every fake gh and git call starts a process, so a full run needs more than the default 5 seconds.
vi.setConfig({ testTimeout: 30_000 });

const LINK = "https://github.com/o/r/pull/7";
const branchRef = "refs/heads/gambitl/units";

async function run(env: PublishEnv) {
  const { out, io } = collect();
  const code = await publish(["--run", RUN_NAME, "--grace", "0"], io, env.deps);
  return { code, out };
}

/** The commit of unit 1, which the rebase of a moved target replaces. */
const unitOne = (env: PublishEnv) => git(env.repo, "log", "--grep", "Cstack-Unit: 1", "--format=%H").slice(0, 12);

/** Rewrites the plan with a new text and commits it. */
const editPlan = (env: PublishEnv, change: (text: string) => string) =>
  commitPlan(env.repo, change(readFileSync(join(env.repo, PLAN_PATH), "utf8")), PLAN_PATH);

const moveMain = (env: PublishEnv) => {
  git(env.repo, "checkout", "-q", "main");
  commitFiles(env.repo, ["main.txt"]);
  git(env.repo, "push", "-q", "origin", "main");
  git(env.repo, "checkout", "-q", "gambitl/units");
};

describe("cstack publish checks the commits that the plan names", () => {
  it("refuses after its own rebase when the Review log names a commit that the rebase replaced, and pushes nothing", async () => {
    const env = makePublishEnv();
    env.scenario({ "gh pr create": { stdout: `${LINK}\n` } });
    const word = unitOne(env);
    editPlan(env, (t) => t.replace("Text of the review log.", `Reviewed the commit ${word}.`));
    commitPlan(env.repo, JSON.stringify({ version: 1, testCommands: { all: "touch tests-ran" } }), ".cstack/settings.json");
    moveMain(env);
    const { code, out } = await run(env);
    expect(existsSync(join(env.repo, "tests-ran"))).toBe(true);
    expect(code).toBe(1);
    expect(out.stderr).toContain(`Review log names the commit \`${word}\`, which is on neither the branch nor`);
    expect(env.pushes().filter((p) => p.startsWith(branchRef))).toEqual([]);
  });

  it("refuses a commit of the Hand-off log that a rebase made gone before it ran", async () => {
    const env = makePublishEnv();
    env.scenario({ "gh pr create": { stdout: `${LINK}\n` } });
    git(env.repo, "checkout", "-q", "-b", "side");
    const gone = commitFiles(env.repo, ["side.txt"]).slice(0, 12);
    git(env.repo, "checkout", "-q", "gambitl/units");
    git(env.repo, "branch", "-D", "side");
    const kept = unitOne(env);
    editPlan(env, (t) => t.replace("Returned a done report.", `Returned a done report for ${kept} and ${gone}.`));
    const { code, out } = await run(env);
    expect(code).toBe(1);
    expect(out.stderr).toContain(`Hand-off log names the commit \`${gone}\``);
    expect(out.stderr).not.toContain(`\`${kept}\``);
    expect(env.pushes().filter((p) => p.startsWith(branchRef))).toEqual([]);
  });

  it("pushes when the Review log names a commit of the branch and the target did not move", async () => {
    const env = makePublishEnv();
    env.scenario({ "gh pr create": { stdout: `${LINK}\n` } });
    git(env.repo, "checkout", "-q", "-b", "side");
    const gone = commitFiles(env.repo, ["side.txt"]).slice(0, 12);
    git(env.repo, "checkout", "-q", "gambitl/units");
    git(env.repo, "branch", "-D", "side");
    const kept = unitOne(env);
    editPlan(env, (t) => t.replace("Text of the review log.", `Reviewed the commit ${gone}.`));
    expect((await run(env)).code).toBe(1);
    editPlan(env, (t) => t.replace(gone, kept));
    const { code } = await run(env);
    expect(code).toBe(0);
    expect(env.pushes().filter((p) => p.startsWith(branchRef))).toHaveLength(1);
  });
});
