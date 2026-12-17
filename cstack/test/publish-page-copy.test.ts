import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { pageFolder, readStoredPage, storePage } from "../src/page/store.js";
import { readState, runFolder, writeState, type RunState } from "../src/run-state.js";
import { slugOf } from "../src/publish/page-copy.js";
import { COPY_NOTE, RUN_NAME, makePublishEnv, run, type PublishEnv } from "./helpers/publish-env.js";
import { commitText, git } from "./helpers/repo.js";

// Every fake gh, glab and git call starts a process, so a full run needs more than the default 5 seconds.
vi.setConfig({ testTimeout: 30_000 });

const LINK = "https://github.com/o/r/pull/7";
const created = { "gh pr create": { stdout: `${LINK}\n` } };
const existing = {
  "gh pr list": { stdout: JSON.stringify([{ url: LINK, headRefOid: "x", isCrossRepository: false }]) },
  [`gh pr view ${LINK} --repo github.com/o/r --json body`]: { stdout: JSON.stringify({ body: "Intro.\n" }) },
  "gh pr edit": { stdout: `${LINK}\n` },
};
const TITLE = "Title: feat(cli): read the page";
const day = 24 * 60 * 60 * 1000;

const copies = (env: PublishEnv) => git(env.repo, "ls-files", "docs/plans").split("\n").filter((f) => f.endsWith(".html"));
const subject = (env: PublishEnv, ref = "HEAD") => git(env.repo, "log", "-1", "--format=%s", ref);
const count = (env: PublishEnv) => Number(git(env.repo, "rev-list", "--count", "HEAD"));
const branchPushes = (env: PublishEnv) => env.pushes().filter((p) => p.startsWith("refs/heads/gambitl/units"));
const storeAgain = (env: PublishEnv, change: (text: string) => string, visuals: { name: string; bytes: Buffer }[] = []) => {
  const folder = pageFolder(runFolder(env.repo, RUN_NAME));
  storePage(folder, change(readStoredPage(runFolder(env.repo, RUN_NAME)) as string), visuals);
};
const settings = (env: PublishEnv, value: object) => commitText(env.repo, JSON.stringify({ version: 1, ...value }), ".cstack/settings.json");

describe("slugOf", () => {
  it("drops the conventional prefix, keeps lowercase letters and digits with single dashes, and never gives an empty slug", () => {
    expect(slugOf("feat(cli): Read the page, now!")).toBe("read-the-page-now");
    expect(slugOf("fix: A  --  B")).toBe("a-b");
    expect(slugOf("???")).toBe("page");
  });

  it("cuts a long title at a dash, near 50 characters", () => {
    const slug = slugOf("feat(cli): make cstack publish commit the HTML page of the run in the plans folder");
    expect(slug).toBe("make-cstack-publish-commit-the-html-page-of-the");
    expect(slug.length).toBeLessThanOrEqual(50);
  });
});

describe("cstack publish keeps a copy of the page of the run", () => {
  it("adds the copy in its own docs commit on the first publish, and pushes it with the branch", async () => {
    const env = makePublishEnv();
    env.scenario(created);
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    const [path] = copies(env);
    expect(path).toMatch(/^docs\/plans\/\d{4}-\d{2}-\d{2}-7-read-the-page\.html$/);
    expect(copies(env)).toHaveLength(1);
    expect(subject(env)).toBe("docs: add the page of the run of ticket #7");
    expect(git(env.repo, "show", "--name-only", "--format=", "HEAD")).toBe(path);
    expect(branchPushes(env)).toEqual([`refs/heads/gambitl/units ${git(env.repo, "rev-parse", "HEAD")}`]);
    expect(git(env.bare, "show", `refs/heads/gambitl/units:${path}`)).toBe(readFileSync(join(env.repo, path), "utf8").replace(/\n$/, ""));
    expect(out.stdout).toContain(`cstack publish: the copy of the page is ${path} (added).`);
    expect(env.bodies()[0]).toContain(COPY_NOTE);
    expect(git(env.repo, "status", "--porcelain", "--untracked-files=no")).toBe("");
  });

  it("starts the head with the Content Security Policy, and holds no script and no address that loads from the network", async () => {
    const env = makePublishEnv();
    env.scenario(created);
    expect((await run(env, ["--grace", "0"])).code).toBe(0);
    const html = readFileSync(join(env.repo, copies(env)[0]), "utf8");
    expect(html).toMatch(/<head>\n<meta http-equiv="Content-Security-Policy" content="default-src 'none'[^"]*">/);
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/\b(?:src|href|action|data)=["']?https?:/i);
    expect(html).not.toMatch(/url\(\s*["']?https?:/i);
    expect(html).not.toContain(LINK);
  });

  it("updates the same file in a new commit when the page changed, and keeps its name on another day", async () => {
    const env = makePublishEnv();
    env.scenario(created);
    expect((await run(env, ["--grace", "0"])).code).toBe(0);
    const [path] = copies(env);
    const first = readFileSync(join(env.repo, path), "utf8");
    env.scenario(existing);
    env.clock.value += 3 * day;
    storeAgain(env, (text) => text.replace(TITLE, "Title: feat(cli): read the new page").replace("- The page replaces the plan file.", "- The page replaces the plan file, and a decision was added."));
    const before = count(env);
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(copies(env)).toEqual([path]);
    expect(count(env)).toBe(before + 1);
    expect(subject(env)).toBe("docs: update the page of the run of ticket #7");
    expect(readFileSync(join(env.repo, path), "utf8")).not.toBe(first);
    expect(readFileSync(join(env.repo, path), "utf8")).toContain("a decision was added");
    expect(out.stdout).toContain(`the copy of the page is ${path} (updated).`);
    expect(branchPushes(env)).toHaveLength(2);
    expect(branchPushes(env)[1]).toBe(`refs/heads/gambitl/units ${git(env.repo, "rev-parse", "HEAD")}`);
  });

  it("adds no commit on a second publish when the page did not change, and does not run the end-to-end tests again", async () => {
    const env = makePublishEnv();
    // The branch adds a test that fails on the old code, so that the check of the new tests lets the push go.
    writeFileSync(join(env.repo, "src/feature.txt"), "x\n");
    mkdirSync(join(env.repo, "test"), { recursive: true });
    writeFileSync(join(env.repo, "test/proves.test.ts"), "needs feature: src/feature.txt\n");
    git(env.repo, "add", "src/feature.txt", "test/proves.test.ts");
    git(env.repo, "commit", "-m", "chore: change");
    settings(env, { testCommands: { ...env.runner.commands, all: "true", endToEnd: "echo run >> e2e-runs.txt" } });
    env.scenario(created);
    const first = await run(env, ["--grace", "0"]);
    expect(first.code, first.out.stderr).toBe(0);
    expect(readFileSync(join(env.repo, "e2e-runs.txt"), "utf8")).toBe("run\n");
    env.scenario(existing);
    const before = count(env);
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(0);
    expect(count(env)).toBe(before);
    expect(subject(env)).toBe("docs: add the page of the run of ticket #7");
    expect(out.stdout).toMatch(/the copy of the page is docs\/plans\/\S+\.html \(unchanged\)\./);
    expect(out.stdout).toContain("so they did not run again");
    expect(readFileSync(join(env.repo, "e2e-runs.txt"), "utf8")).toBe("run\n");
  });

  it("commits the copy with --checks-only and pushes nothing", async () => {
    const env = makePublishEnv();
    const { code, out } = await run(env, ["--checks-only"]);
    expect(code).toBe(0);
    expect(copies(env)).toHaveLength(1);
    expect(subject(env)).toBe("docs: add the page of the run of ticket #7");
    expect(out.stdout).toMatch(/the copy of the page is docs\/plans\/\S+\.html \(added\)\./);
    expect(env.pushes()).toEqual([]);
    expect(env.calls().filter((c) => c.program !== "ssh")).toEqual([]);
    const again = await run(env, ["--checks-only"]);
    expect(again.out.stdout).toContain("(unchanged)");
  });

  it("never overwrites a copy that the target branch already holds for the same ticket", async () => {
    const env = makePublishEnv({ onMain: { "docs/plans/2026-01-01-7-old-page.html": "<p>old</p>\n" } });
    expect((await run(env, ["--checks-only"])).code).toBe(0);
    expect(git(env.repo, "ls-files", "docs/plans")).toContain("2026-01-01-7-old-page.html");
    expect(copies(env)).toHaveLength(2);
    expect(readFileSync(join(env.repo, "docs/plans/2026-01-01-7-old-page.html"), "utf8")).toBe("<p>old</p>\n");
  });
});

describe("cstack publish writes no copy when it refuses", () => {
  const noCopy = (env: PublishEnv) => {
    expect(existsSync(join(env.repo, "docs", "plans"))).toBe(false);
    expect(subject(env)).toBe("docs: add x");
    expect(env.pushes()).toEqual([]);
  };

  it("refuses an open build phase and a page that still says not yet", async () => {
    const open = makePublishEnv({ state: (s: RunState) => ({ ...s, phases: { ...s.phases, build: {} } }) });
    expect((await run(open, ["--checks-only"])).code).toBe(1);
    noCopy(open);
    const notYet = makePublishEnv({ page: (text) => text.slice(0, text.indexOf("## Pull request")) + "## Pull request\n\nnot yet\n" });
    const { code, out } = await run(notYet, ["--checks-only"]);
    expect(code).toBe(1);
    expect(out.stderr).toContain("still holds `not yet`");
    noCopy(notYet);
  });

  const quoting = (quote: (home: string) => string) =>
    makePublishEnv({ page: (text, home) => text.replace("- The page replaces the plan file.", `- The page replaces the plan file, see ${quote(home)}.`) });
  // The settings file stays out of the commits, as a file that git does not track, so the branch keeps its commits.
  const strict = (env: PublishEnv) => {
    mkdirSync(join(env.repo, ".cstack"), { recursive: true });
    writeFileSync(join(env.repo, ".cstack", "settings.json"), JSON.stringify({ version: 1, strictHomePaths: true }));
    return env;
  };
  const refusedLine = async (env: PublishEnv) => {
    const { code, out } = await run(env, ["--checks-only"]);
    expect(code).toBe(1);
    expect(out.stderr).toMatch(/- the page, line \d+: `/);
    expect(out.stderr).toContain("cstack page save <file> --run 7");
    expect(out.stderr).toContain("`cstack publish --run 7` again");
    noCopy(env);
    return out.stderr;
  };

  it("refuses a page that quotes the home folder of the person who runs it, and names the line", async () => {
    const stderr = await refusedLine(quoting((home) => `${home}/work/file.ts`));
    expect(stderr).not.toContain("strictHomePaths");
  });

  it("lets another home folder, such as /home/node/app, pass when strictHomePaths is not set", async () => {
    for (const quote of ["/home/node/app", "/Users/jane/work/file.ts", "-Users-jane-work-repo"]) {
      const env = quoting(() => quote);
      expect((await run(env, ["--checks-only"])).code).toBe(0);
      expect(copies(env)).toHaveLength(1);
      expect(readFileSync(join(env.repo, copies(env)[0]), "utf8")).toContain(quote);
    }
  });

  it("refuses another home folder and the dashed form when strictHomePaths is true, and names the setting", async () => {
    for (const quote of ["/home/node/app", "/Users/jane/work/file.ts", "/home/jane/work", "-Users-jane-work-repo"]) {
      const stderr = await refusedLine(strict(quoting(() => quote)));
      expect(stderr).toContain("The setting `strictHomePaths` of `.cstack/settings.json` is true");
    }
  });

  it("accepts the sample names user, someone and runner, also when strictHomePaths is true", async () => {
    for (const mode of [(env: PublishEnv) => env, strict]) {
      const env = mode(makePublishEnv({ page: (text) => text.replace("- The page replaces the plan file.", "- See /Users/user/a, /home/someone/b and /Users/runner/c.") }));
      expect((await run(env, ["--checks-only"])).code).toBe(0);
      expect(copies(env)).toHaveLength(1);
    }
  });

  it("refuses a visual and a reason of the line no new behaviour that hold the home folder of the person who runs it", async () => {
    const withVisual = makePublishEnv({ page: (text) => text.replace("# Page: read the page", "# Page: read the page\n\n![A picture](chart.svg)") });
    storeAgain(withVisual, (text) => text, [{ name: "chart.svg", bytes: Buffer.from(`<svg><text>${withVisual.home}/secret</text></svg>`) }]);
    const first = await run(withVisual, ["--checks-only"]);
    expect(first.code).toBe(1);
    expect(first.out.stderr).toMatch(/- the visual `chart\.svg`, line 1: `/);
    noCopy(withVisual);
    const reason = makePublishEnv();
    const state = readState(reason.repo, RUN_NAME) as RunState;
    writeState(reason.repo, RUN_NAME, { ...state, noNewBehaviour: { reason: `The change is only in ${reason.home}/notes.`, time: "2026-11-01T00:00:00.000Z" } });
    const second = await run(reason, ["--checks-only"]);
    expect(second.code).toBe(1);
    expect(second.out.stderr).toContain('the reason of the line "no new behaviour"');
    noCopy(reason);
  });

  it("refuses a visual that holds another home folder only when strictHomePaths is true", async () => {
    const visual = (env: PublishEnv) => {
      storeAgain(env, (text) => text.replace("# Page: read the page", "# Page: read the page\n\n![A picture](chart.svg)"), [
        { name: "chart.svg", bytes: Buffer.from("<svg><text>/Users/jane/secret</text></svg>") },
      ]);
      return env;
    };
    expect((await run(visual(makePublishEnv()), ["--checks-only"])).code).toBe(0);
    const env = strict(visual(makePublishEnv()));
    const { code, out } = await run(env, ["--checks-only"]);
    expect(code).toBe(1);
    expect(out.stderr).toMatch(/- the visual `chart\.svg`, line 1: `\/Users\/jane\/secret`/);
    noCopy(env);
  });

  it("refuses when commitSubjectPattern does not accept the subject of the copy commit, and says what to ask the user", async () => {
    const env = makePublishEnv();
    mkdirSync(join(env.repo, ".cstack"), { recursive: true });
    writeFileSync(join(env.repo, ".cstack", "settings.json"), JSON.stringify({ version: 1, commitSubjectPattern: "^(feat\\(cli\\)|docs: add x$)" }));
    const { code, out } = await run(env, ["--checks-only"]);
    expect(code).toBe(1);
    expect(out.stderr).toContain('"docs: add the page of the run of ticket #7"');
    expect(out.stderr).toContain("`^(feat\\(cli\\)|docs: add x$)`");
    expect(out.stderr).toContain("ask the user to widen it");
    noCopy(env);
  });

  it("refuses when the checks of the new tests refuse", async () => {
    const env = makePublishEnv();
    // The branch changes no test file, so the check of the new tests refuses.
    settings(env, { testCommands: { all: "true" } });
    const { code, out } = await run(env, ["--checks-only"]);
    expect(code).toBe(1);
    expect(out.stderr).toContain("adds or changes no test file");
    expect(copies(env)).toEqual([]);
    expect(subject(env)).toBe("chore: add a file");
  });
});

describe("cstack publish when the commit of the copy fails", () => {
  it("exits with 5, puts the file back, pushes nothing, and works once the cause is gone", async () => {
    const env = makePublishEnv();
    env.scenario(created);
    const hook = join(env.repo, ".git", "hooks", "pre-commit");
    writeFileSync(hook, "#!/bin/sh\necho 'hook says no' >&2\nexit 1\n");
    chmodSync(hook, 0o755);
    const { code, out } = await run(env, ["--grace", "0"]);
    expect(code).toBe(5);
    expect(out.stderr).toContain("could not commit the copy of the page");
    expect(out.stderr).toContain("hook says no");
    expect(out.stderr).toContain("then run `cstack publish --run 7` again");
    expect(existsSync(join(env.repo, "docs", "plans", copies(env)[0] ?? "none"))).toBe(false);
    expect(git(env.repo, "status", "--porcelain")).not.toContain("docs/plans/");
    expect(copies(env)).toEqual([]);
    expect(env.pushes()).toEqual([]);
    writeFileSync(hook, "#!/bin/sh\nexit 0\n");
    const next = await run(env, ["--grace", "0"]);
    expect(next.code).toBe(0);
    expect(copies(env)).toHaveLength(1);
  });
});
