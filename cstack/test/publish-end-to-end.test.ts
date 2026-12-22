import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { git, makeRepo } from "./helpers/repo.js";

async function load() {
  return (await import("../src/publish/end-to-end-tests.js")).checkEndToEnd;
}

function repo() {
  const root = makeRepo();
  const head = git(root, "rev-parse", "HEAD");
  return { root, head };
}

describe("checkEndToEnd", () => {
  it("says that the repository has no integration or end-to-end test when testCommands.endToEnd is not set, and runs nothing", async () => {
    const checkEndToEnd = await load();
    const { root, head } = repo();
    const a = await checkEndToEnd({ root, run: "7", commands: undefined, head, passedOn: undefined });
    const b = await checkEndToEnd({ root, run: "7", commands: { all: "touch all-ran" }, head, passedOn: undefined });
    for (const r of [a, b]) {
      expect(r.kind).toBe("none");
      if (r.kind === "none") {
        expect(r.line).toBe("publish: integration and end-to-end tests: none, because .cstack/settings.json has no testCommands.endToEnd");
        expect(r.pullRequestLine).toBe("This repository has no integration or end-to-end test, because `.cstack/settings.json` has no `testCommands.endToEnd`.");
      }
    }
    expect(existsSync(join(root, "all-ran"))).toBe(false);
  });

  it("runs testCommands.endToEnd from the root and gives the lines of a pass with the short commit", async () => {
    const checkEndToEnd = await load();
    const { root, head } = repo();
    const r = await checkEndToEnd({ root, run: "7", commands: { all: "true", endToEnd: "touch ran-here" }, head, passedOn: undefined });
    expect(existsSync(join(root, "ran-here"))).toBe(true);
    expect(r.kind).toBe("passed");
    if (r.kind === "passed") {
      expect(r.commit).toBe(head);
      expect(r.line).toBe(`publish: integration and end-to-end tests: passed on commit ${head.slice(0, 7)}`);
      expect(r.pullRequestLine).toBe(`The integration and end-to-end tests of \`testCommands.endToEnd\` passed on commit \`${head.slice(0, 7)}\` before the push.`);
    }
  });

  it("refuses when testCommands.endToEnd fails, with the end of its output and the credentials of a URL hidden", async () => {
    const checkEndToEnd = await load();
    const { root, head } = repo();
    const r = await checkEndToEnd({ root, run: "7", commands: { all: "true", endToEnd: "echo see https://user:secret@example.com/x; exit 3" }, head, passedOn: undefined });
    expect(r.kind).toBe("refused");
    if (r.kind === "refused") {
      expect(r.message).toContain("The integration and end-to-end tests failed, so nothing was pushed. Fix them, commit, and run `cstack publish --run 7` again.\n");
      expect(r.message).toContain("see https://");
      expect(r.message).not.toContain("secret");
    }
  });

  it("refuses when testCommands.endToEnd reaches testCommands.endToEndTimeoutMinutes, and names the limit", async () => {
    const checkEndToEnd = await load();
    const { root, head } = repo();
    const r = await checkEndToEnd({ root, run: "7", commands: { all: "true", endToEnd: "sleep 5", endToEndTimeoutMinutes: 1 }, head, passedOn: undefined, minuteMs: 200 });
    expect(r.kind).toBe("refused");
    if (r.kind === "refused") {
      expect(r.message).toContain("time limit of 1 minute(s)");
      expect(r.message).toContain("Ask the user for this change to .cstack/settings.json: if the tests need more time, raise testCommands.endToEndTimeoutMinutes.");
      expect(r.message).toContain("Open that stop with `cstack report submit question --topic security --run 7`.");
      expect(r.message).not.toContain("Raise testCommands.endToEndTimeoutMinutes");
    }
  });

  it("refuses and names each tracked file that testCommands.endToEnd changed", async () => {
    const checkEndToEnd = await load();
    const { root, head } = repo();
    const r = await checkEndToEnd({ root, run: "7", commands: { all: "true", endToEnd: "echo more >> README.md" }, head, passedOn: undefined });
    expect(r.kind).toBe("refused");
    if (r.kind === "refused") {
      expect(r.message).toBe("The integration and end-to-end tests changed these tracked files, so nothing was pushed: README.md. Commit them or put them back, then run `cstack publish --run 7` again.");
    }
  });

  it("says that a tool failed when git cannot list the tracked files after testCommands.endToEnd, and runs it in the root", async () => {
    const checkEndToEnd = await load();
    const { root, head } = repo();
    const r = await checkEndToEnd({ root, run: "7", commands: { all: "true", endToEnd: "touch ran-here && echo broken > .git/index" }, head, passedOn: undefined });
    expect(existsSync(join(root, "ran-here"))).toBe(true);
    expect(r.kind).toBe("tool failed");
    if (r.kind === "tool failed") {
      expect(r.message).toContain("git could not list the tracked files that the integration and end-to-end tests changed, so nothing was pushed.");
    }
  });

  it("says that a tool failed when git cannot read HEAD after testCommands.endToEnd", async () => {
    const checkEndToEnd = await load();
    const { root, head } = repo();
    const r = await checkEndToEnd({ root, run: "7", commands: { all: "true", endToEnd: "touch ran-here && echo 'ref: refs/heads/missing' > .git/HEAD" }, head, passedOn: undefined });
    expect(existsSync(join(root, "ran-here"))).toBe(true);
    expect(r.kind).toBe("tool failed");
    if (r.kind === "tool failed") {
      expect(r.message).toContain("git could not read HEAD after the integration and end-to-end tests, so nothing was pushed.");
      expect(r.message).not.toContain("HEAD moved");
    }
  });

  it("refuses when HEAD moves while testCommands.endToEnd runs", async () => {
    const checkEndToEnd = await load();
    const { root, head } = repo();
    const r = await checkEndToEnd({ root, run: "7", commands: { all: "true", endToEnd: "git -c user.name=t -c user.email=t@example.com -c commit.gpgsign=false commit --allow-empty -qm moved" }, head, passedOn: undefined });
    expect(r.kind).toBe("refused");
    if (r.kind === "refused") {
      expect(r.message).toContain(`HEAD moved from ${head.slice(0, 7)} to `);
      expect(r.message).toContain("Nothing was pushed.");
    }
  });

  it("does not run testCommands.endToEnd again on the commit where it already passed, and says so", async () => {
    const checkEndToEnd = await load();
    const { root, head } = repo();
    const r = await checkEndToEnd({ root, run: "7", commands: { all: "true", endToEnd: "exit 1" }, head, passedOn: head });
    expect(r.kind).toBe("passed before");
    if (r.kind === "passed before") {
      expect(r.line).toBe(`publish: integration and end-to-end tests: passed on commit ${head.slice(0, 7)} in an earlier run, so they did not run again`);
      expect(r.pullRequestLine).toBe(`The integration and end-to-end tests of \`testCommands.endToEnd\` passed on commit \`${head.slice(0, 7)}\` before the push.`);
    }
  });

  it("stops a process that testCommands.endToEnd leaves running", async () => {
    const checkEndToEnd = await load();
    const { root, head } = repo();
    const r = await checkEndToEnd({ root, run: "7", commands: { all: "true", endToEnd: "sleep 30 & echo $! > pid" }, head, passedOn: undefined });
    expect(r.kind).toBe("passed");
    const pid = Number(readFileSync(join(root, "pid"), "utf8").trim());
    const end = Date.now() + 2000;
    let alive = true;
    while (alive && Date.now() < end) {
      try { process.kill(pid, 0); await new Promise((x) => setTimeout(x, 50)); } catch { alive = false; }
    }
    expect(alive).toBe(false);
  });
});
