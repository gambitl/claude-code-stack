import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { runFolder } from "../src/run-state.js";
import { RUN_NAME, COPY_NOTE, commitPageCopy, makePublishEnv, run, NO_E2E_LINE, expectToolFailedAction, storedPullRequest, type Answer, type PublishEnv } from "./helpers/publish-env.js";
import { commitFiles, commitText, git } from "./helpers/repo.js";

// Every fake gh, glab and git call starts a process, so a full run needs more than the default 5 seconds.
vi.setConfig({ testTimeout: 30_000 });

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
    const pullRequest = storedPullRequest(env);
    expect(creates(env)).toHaveLength(1);
    const args = creates(env)[0].args;
    expect(args).toEqual(expect.arrayContaining(["--base", "main", "--head", "gambitl/units", `--title=${pullRequest.title}`]));
    expect(env.bodies()).toHaveLength(1);
    expect(env.bodies()[0].startsWith(`${pullRequest.body}\n\n`)).toBe(true);
    expect(env.bodies()[0]).toContain(NO_E2E_LINE);
    for (const c of env.calls().filter((c) => c.program === "gh" && c.args[0] === "pr")) {
      expect(c.args.join(" ")).toContain("--repo github.com/o/r");
    }
    expect(record(env)).toMatchObject({ pullRequest: LINK, pushes: [{ commit: head(env) }] });
    expect(out.stdout).toContain(LINK);
  });

  it("pushes a branch whose commits carry no Cstack-Unit trailer", async () => {
    const env = makePublishEnv();
    env.scenario(created);
    expect(git(env.repo, "log", "--format=%B", "main..HEAD")).not.toContain("Cstack-Unit");
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(env.pushes()).toEqual([`${branchRef} ${head(env)}`]);
  });

  it("pushes the run of a stop once the answer is recorded", async () => {
    const stop = { number: 1, time: "2026-12-01T10:00:00.000Z", topic: "architecture" as const, question: "Which flag?", moment: "after-build" as const };
    const open = makePublishEnv({ state: (state) => ({ ...state, stops: [stop] }) });
    open.scenario(created);
    expect((await run(open, ["--grace", "0"])).code).toBe(1);
    expect(open.pushes()).toEqual([]);
    const answered = makePublishEnv({ state: (state) => ({ ...state, stops: [{ ...stop, answer: { time: "2026-12-01T11:00:00.000Z", text: "Use the flag." } }] }) });
    answered.scenario(created);
    expect((await run(answered, ["--grace", "0"])).code).toBe(0);
    expect(answered.pushes()).toEqual([`${branchRef} ${head(answered)}`]);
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
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expectToolFailedAction(out.stderr);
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
      page: (t) => t.replace("Title: feat(cli): read the page", "Title: x $(touch pwned) `id`").replace("It reads the page.", "Body `touch pwned2` $(touch pwned3)"),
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
    expectToolFailedAction(out.stderr);
    expect(out.stderr).toContain("boom");
    expect(out.stderr).not.toContain("tok@");
    expect(record(env)).toMatchObject({ pullRequest: "", pushes: [{ commit: head(env) }] });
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
    await commitPageCopy(env);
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
    expect(out.stderr).toContain("Fix the cause test-first, in a new commit.");
    expect(out.stderr).toContain('Add one item to the "Improve" heading of the retrospective in the same commit.');
    expect(out.stderr).toContain("Fix a real security finding the same way.");
    expect(out.stderr).toContain("`gh pr edit`");
    expect(out.stderr).toContain("so a change of the page does not reach an open pull request");
    expect(out.stderr).toContain("Then run `cstack publish --run 7` again.");
    expect(out.stderr).toContain("tell the user which check fails and why");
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
    expect(out.stderr).toContain("Tell the user that these checks still run, together with the line below that names the comments that still wait, when there is one.");
    expect(record(env).checks).toMatch(/timed out/);
  });

  it("gives 6 and names both when one check failed and one is pending at the timeout", async () => {
    const env = makePublishEnv();
    env.scenario({ ...base, "gh pr checks": checks(check("lint", "fail"), check("slow", "pending")) });
    const { code, out } = await run(env, ["--grace", "0", "--timeout", "1", "--poll", "20"]);
    expect(code).toBe(6);
    expect(out.stderr).toContain("lint");
    expect(out.stderr).toContain("slow");
    expect(out.stderr).toContain("Then run `cstack publish --run 7` again.");
    expect(out.stderr).not.toContain("Tell the user that these checks still run");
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
    expect(out.stderr).toContain("Tell the user that the pull request never showed the pushed commit");
    expect(env.calls().filter((c) => c.args.slice(0, 2).join(" ") === "pr checks")).toHaveLength(0);
  });

  it("gives 5 when gh pr checks fails without JSON and without the no checks message", async () => {
    const env = makePublishEnv();
    env.scenario({ ...base, "gh pr checks": { stderr: "boom\n", code: 1 } });
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expectToolFailedAction(out.stderr);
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
    expect(out.stderr.indexOf("Then run `cstack publish --run 7` again.")).toBeGreaterThan(-1);
    expect(out.stderr.indexOf("Then run `cstack publish --run 7` again.")).toBeLessThan(out.stderr.indexOf("These waiting comments"));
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
    expect(first.out.stderr).toContain("cstack publish: All checks passed. The pull request is open, but 1 waiting comment(s) could not be posted. Run `cstack publish --run 7` once more to post them. If they still fail, tell the user which waiting comments still wait.\n- '#12': ");
    expect(first.out.stderr).not.toContain("\u001b");
    expect(record(env).comments ?? []).toEqual([]);
    const second = await run(env, ["--grace", "0"]);
    expect(second.code).toBe(0);
    expect(posts(env)).toHaveLength(2);
    expect(record(env).comments).toEqual([{ key: "#12", time: expect.any(String) }]);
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
    const pullRequest = storedPullRequest(env);
    const body = env.bodies()[0];
    expect(body.startsWith(`${pullRequest.body}\n\n${START}\n## Checks at the push\n`)).toBe(true);
    // The line about the integration and end-to-end tests is inside the section, before its closing marker.
    expect(body.endsWith(`\n\n${NO_E2E_LINE}\n\n${COPY_NOTE}\n${END}`)).toBe(true);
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
    commitText(env.repo, JSON.stringify({ version: 1, testCommands: { ...env.runner.commands, all: "true", endToEnd: "true" } }), ".cstack/settings.json");
    const { code } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    const body = env.bodies()[0];
    // The checks ran on the commit before the copy commit.
    const short = git(env.repo, "rev-parse", "HEAD~1").slice(0, 7);
    expect(body).toContain(`passed on commit \`${short}\` before the push.\n\n${COPY_NOTE}\n${END}\n\nFooter.`);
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
    expect(out.stderr).toContain("The push is done and the pull request is open.");
    expect(out.stderr).toContain("Run `cstack publish --run 7` once more.");
    expect(out.stderr).toContain("When it fails again, tell the user that the section of the checks is out of date.");
  });
});
