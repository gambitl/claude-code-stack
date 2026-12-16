import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { next } from "../src/commands/next.js";
import type { PhaseName } from "../src/phases.js";
import { markDone } from "../src/run-progress.js";
import { createRun, readState, runFolder, currentRunPath, writeCurrentRun } from "../src/run-state.js";
import { readPlan } from "../src/plan/read.js";
import { saveReport } from "../src/report/reports.js";
import { TRACE_FILE } from "../src/hook/trace.js";
import { collect, commitFiles, commitPlan, git, makeRepo } from "./helpers/plan-repo.js";

const packageRoot = join(import.meta.dirname, "fixtures/next");
const packageVersion = (JSON.parse(readFileSync(join(import.meta.dirname, "../package.json"), "utf8")) as { version: string }).version;
const fixture = (name: string) => readFileSync(join(import.meta.dirname, "fixtures/plans", name), "utf8");
const NOW = () => new Date("2026-11-19T09:00:00.000Z");

const RUN = "1";
/** Starts the run `1` for a plan file, as `cstack next --done ticket` does. */
const start = (dir: string, plan = "docs/plans/x.md") => run(dir, "--done", "ticket", "--run", "#1", "--plan", plan);
/** Creates the run `1` and points the worktree at it, without closing any phase. */
function begin(dir: string, plan = "docs/plans/x.md"): void {
  createRun(dir, RUN, "#1", plan, readPlan(readFileSync(join(dir, plan), "utf8")));
  writeCurrentRun(dir, RUN);
}

async function run(cwd: string, ...args: string[]) {
  const { out, io } = collect();
  const code = await next(args, io, { cwd, packageRoot, now: NOW });
  return { code, ...out };
}
/** Writes the trace of the hook in the run folder of a plan, and creates the folder when it is missing. */
function writeTrace(dir: string, run: string = RUN): void {
  const folder = runFolder(dir, run);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, TRACE_FILE), "{}\n");
}
const markers = (text: string) => text.match(/marker-[a-z-]+/g) ?? [];

describe("cstack next", () => {
  it("refuses --phase briefing while document is not done", async () => {
    const dir = makeRepo();
    commitPlan(dir, fixture("approved.md"), "docs/plans/x.md");
    await start(dir);
    const result = await run(dir, "--phase", "briefing");
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("document");
    expect(result.stdout).toBe("");
  });

  it("prints the run line and one guide in a fresh repository and records nothing", async () => {
    const dir = makeRepo();
    const result = await run(dir);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Run: none yet. Phase 1 of 15: ticket, in the main conversation.");
    expect(markers(result.stdout)).toEqual(["marker-ticket"]);
    expect(existsSync(join(dir, ".git", "cstack"))).toBe(false);
  });

  it("prints a guide that starts with a block-like comment as it is", async () => {
    const root = mkdtempSync(join(tmpdir(), "cstack-next-"));
    try {
      mkdirSync(join(root, "guides", "resolve-issue"), { recursive: true });
      const text = "<!-- mandatory steps\ncommand: cstack next\n-->\n\nGuide of ticket. marker-ticket\n";
      writeFileSync(join(root, "guides", "resolve-issue", "ticket.md"), text);
      const dir = makeRepo();
      const { out, io } = collect();
      const code = await next([], io, { cwd: dir, packageRoot: root, now: NOW });
      expect(code).toBe(0);
      expect(out.stdout).toContain("Run: none yet.");
      expect(out.stdout.endsWith(text)).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("starts at build for an approved plan and records startedAt", async () => {
    const dir = makeRepo();
    commitPlan(dir, fixture("approved.md"), "docs/plans/x.md");
    writeTrace(dir);
    begin(dir);
    const result = await run(dir);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Phase 6 of 15: build, in the executor.");
    expect(markers(result.stdout)).toEqual(["marker-build"]);
    expect(readState(dir, RUN)?.phases.build?.startedAt).toBe("2026-11-19T09:00:00.000Z");
  });

  it("uses the current run without --run", async () => {
    const dir = makeRepo();
    commitPlan(dir, fixture("approved.md"), "docs/plans/x.md");
    writeTrace(dir);
    await start(dir);
    const result = await run(dir);
    expect(result.stdout).toContain("Run: docs/plans/x.md. Phase 6 of 15: build");
  });

  it("refuses an unknown phase with exit 2 and lists the names", async () => {
    const dir = makeRepo();
    const result = await run(dir, "--phase", "deploy");
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("ticket, dependencies, code-map");
  });

  it("exits with 3 on an unknown plan format", async () => {
    const dir = makeRepo();
    commitPlan(dir, fixture("format-3.md"), "docs/plans/x.md");
    const result = await start(dir);
    expect(result.code).toBe(3);
    expect(result.stderr).toContain("9.0.0");
  });

  it("refuses a plan path outside the repository", async () => {
    const dir = makeRepo();
    expect((await start(dir, "../other/plan.md")).code).toBe(2);
    expect((await start(dir, "/etc/hosts")).code).toBe(2);
  });

  it("--new deletes current-run, keeps the run folder and prints the ticket guide", async () => {
    const dir = makeRepo();
    commitPlan(dir, fixture("approved.md"), "docs/plans/x.md");
    await start(dir);
    const result = await run(dir, "--new");
    expect(result.code).toBe(0);
    expect(markers(result.stdout)).toEqual(["marker-ticket"]);
    expect(existsSync(currentRunPath(dir))).toBe(false);
    expect(existsSync(runFolder(dir, RUN))).toBe(true);
  });

  it("refuses with 1 when the start condition of the next phase fails", async () => {
    const dir = makeRepo();
    commitPlan(dir, fixture("approved.md"), "docs/plans/x.md");
    await start(dir);
    const result = await run(dir, "--phase", "publish");
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("The phase ready is not done.");
    expect(readState(dir, RUN)?.phases.publish?.startedAt).toBeUndefined();
  });

  it("treats mixed flags as usage errors", async () => {
    const dir = makeRepo();
    expect((await run(dir, "--done", "ticket", "--phase", "ticket")).code).toBe(2);
    expect((await run(dir, "--new", "--plan", "x.md")).code).toBe(2);
  });

  describe("--done", () => {
    const PLAN = "docs/plans/x.md";
    const at = (iso: string) => () => new Date(iso);
    async function runAt(cwd: string, iso: string, ...args: string[]) {
      const { out, io } = collect();
      const code = await next(args, io, { cwd, packageRoot, now: at(iso) });
      return { code, ...out };
    }
    const OFFSET = /\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d/;
    // A plan that is finished and approved, but whose planning phases are not done yet.
    const draft = () =>
      fixture("approved.md")
        .replace("Approved at: 2026-11-18T14:32:05+01:00", "Approved at: not yet")
        .replace("Written by: cstack 0.1.0", "Written by: cstack 0.0.0")
        .replace("- Answer: open", "- Answer: A short name. The maintainer, 2026-11-19.");
    const readyPlan = () =>
      fixture("ready-for-review.md")
        .replace("Status: ready for review", "Status: approved")
        .replace("Ready for review at: 2026-11-18T18:00:00+01:00", "Ready for review at: not yet");
    const planText = (dir: string) => readFileSync(join(dir, PLAN), "utf8");
    function startRun(dir: string, done: string[], iso = "2026-11-19T07:00:00.000Z") {
      begin(dir);
      for (const name of done) markDone(dir, RUN, name as never, new Date(iso));
    }
    const FIRST_NINE = ["ticket", "dependencies", "code-map", "questions", "plan", "build", "review", "independent-review", "update-branch"];

    it("refuses --done briefing while document is not done", async () => {
      const dir = makeRepo();
      commitPlan(dir, fixture("approved.md"), PLAN);
      begin(dir);
      const result = await run(dir, "--done", "briefing");
      expect(result.code).toBe(1);
      expect(result.stderr).toContain("document");
      expect(readState(dir, RUN)?.phases.briefing?.doneAt).toBeUndefined();
    });

    it("--done ticket without --run and --plan exits with 2", async () => {
      const dir = makeRepo();
      commitPlan(dir, draft(), PLAN);
      begin(dir);
      expect((await run(dir, "--done", "ticket")).code).toBe(2);
    });

    it("--done without any run exits with 2", async () => {
      const dir = makeRepo();
      expect((await run(dir, "--done", "plan")).code).toBe(2);
    });

    it("--done ticket creates the run, writes the version and prints only the dependencies guide", async () => {
      const dir = makeRepo();
      commitPlan(dir, draft(), PLAN);
      const result = await run(dir, "--done", "ticket", "--run", "#1", "--plan", PLAN);
      expect(result.code).toBe(0);
      expect(planText(dir)).toContain(`Written by: cstack ${packageVersion}\n`);
      expect(result.stdout).toContain("Phase 2 of 15: dependencies, in the main conversation.");
      expect(markers(result.stdout)).toEqual(["marker-dependencies"]);
      expect(readState(dir, RUN)?.phases.ticket?.doneAt).toBe("2026-11-19T09:00:00.000Z");
      expect(readState(dir, RUN)?.phases.dependencies?.startedAt).toBe("2026-11-19T09:00:00.000Z");
    });

    it("--done plan names an open question and a Status that is not approved", async () => {
      const dir = makeRepo();
      commitPlan(dir, draft().replace("- Answer: A short name. The maintainer, 2026-11-19.", "- Answer: open"), PLAN);
      startRun(dir, ["ticket", "dependencies", "code-map", "questions"]);
      const open = await run(dir, "--done", "plan");
      expect(open.code).toBe(1);
      expect(open.stderr).toContain("Blocking question 2");
      const dir2 = makeRepo();
      commitPlan(dir2, draft().replace("Status: approved", "Status: draft"), PLAN);
      startRun(dir2, ["ticket", "dependencies", "code-map", "questions"]);
      const status = await run(dir2, "--done", "plan");
      expect(status.code).toBe(1);
      expect(status.stderr).toContain("Status");
      expect(planText(dir2)).toContain("Approved at: not yet");
    });

    const withFact = (fact: string, base = draft()) => base.replace("## Facts\n\nnone", `## Facts\n\n${fact}`);
    const factLine = (text: string) => text.split("\n").findIndex((l) => l.startsWith("- The ")) + 1;
    const GOOD_FACT = '- The readme starts. Source: `README.md`, line 1: "start"';
    const BAD_FACT = '- The readme ends. Source: `README.md`, line 1: "finish"';
    const badMessage = (text: string) => `The fact at line ${factLine(text)} of the plan: line 1 of \`README.md\` does not hold the quoted text.`;
    const FOUR = ["ticket", "dependencies", "code-map", "questions"];

    it("--done plan passes a fact that points to its line and refuses one that does not", async () => {
      const dir = makeRepo();
      commitPlan(dir, withFact(GOOD_FACT), PLAN);
      startRun(dir, FOUR);
      writeTrace(dir);
      expect((await run(dir, "--done", "plan")).code).toBe(0);
      const dir2 = makeRepo();
      const text = withFact(BAD_FACT);
      commitPlan(dir2, text, PLAN);
      startRun(dir2, FOUR);
      const result = await run(dir2, "--done", "plan");
      expect(result.code).toBe(1);
      expect(result.stderr).toContain("cstack: the phase plan cannot be closed.");
      expect(result.stderr).toContain(badMessage(text));
      expect(planText(dir2)).toContain("Approved at: not yet");
      expect(readState(dir2, RUN)?.phases.plan?.doneAt).toBeUndefined();
    });

    it("--done plan lists a wrong fact next to a Status that is not approved", async () => {
      const dir = makeRepo();
      const text = withFact(BAD_FACT, draft().replace("Status: approved", "Status: draft"));
      commitPlan(dir, text, PLAN);
      startRun(dir, FOUR);
      const result = await run(dir, "--done", "plan");
      expect(result.code).toBe(1);
      expect(result.stderr).toContain("Status is not `approved`.");
      expect(result.stderr).toContain(badMessage(text));
    });

    it("--done plan refuses a user source whose date does not exist", async () => {
      const dir = makeRepo();
      const text = withFact("- The maintainer chose a long flag. Source: the user, on 2026-02-30");
      commitPlan(dir, text, PLAN);
      startRun(dir, FOUR);
      const result = await run(dir, "--done", "plan");
      expect(result.code).toBe(1);
      expect(result.stderr).toContain(`The fact at line ${factLine(text)} of the plan: its user source has no real date in the form YYYY-MM-DD.`);
    });

    it("--done plan writes Approved at with an offset and prints the executor line only", async () => {
      const dir = makeRepo();
      commitPlan(dir, draft(), PLAN);
      startRun(dir, ["ticket", "dependencies", "code-map", "questions"]);
      writeTrace(dir);
      const result = await run(dir, "--done", "plan");
      expect(result.code).toBe(0);
      expect(planText(dir)).toMatch(new RegExp(`Approved at: ${OFFSET.source}\\n`));
      expect(result.stdout).toBe("The next phase, build, runs in the executor. Launch the executor with the run name and the plan file path.\n");
    });

    it("a second --done plan says it is already done and keeps Approved at", async () => {
      const dir = makeRepo();
      commitPlan(dir, draft(), PLAN);
      startRun(dir, ["ticket", "dependencies", "code-map", "questions"]);
      writeTrace(dir);
      await run(dir, "--done", "plan");
      const before = planText(dir);
      const again = await runAt(dir, "2027-01-01T00:00:00.000Z", "--done", "plan");
      expect(again.code).toBe(0);
      expect(again.stdout).toContain("plan is already done.");
      expect(planText(dir)).toBe(before);
    });

    it("--done questions refuses an open question, names it and the form of its date, and closes once the section holds none", async () => {
      const dir = makeRepo();
      const open = draft().replace("- Answer: A short name. The maintainer, 2026-11-19.", "- Answer: open");
      commitPlan(dir, open, PLAN);
      startRun(dir, ["ticket", "dependencies", "code-map"]);
      const refused = await run(dir, "--done", "questions");
      expect(refused.code).toBe(1);
      expect(refused.stdout).toBe("");
      expect(refused.stderr).toContain("cstack: the phase questions cannot be closed.");
      expect(refused.stderr).toContain("Blocking question 2 (Which name) is still open.");
      expect(refused.stderr).toContain(
        "Only the person on the `- For:` line of a question can answer it. Write that answer after `- Answer:`, with its source and its date in the form YYYY-MM-DD.",
      );
      expect(readState(dir, RUN)?.phases.questions?.doneAt).toBeUndefined();
      const body = open.slice(open.indexOf("## Blocking questions"), open.indexOf("## Changes to what the ticket fixes"));
      commitPlan(dir, open.replace(body, "## Blocking questions\n\nnone\n\n"), PLAN);
      const closed = await run(dir, "--done", "questions");
      expect(closed.code).toBe(0);
      expect(readState(dir, RUN)?.phases.questions?.doneAt).toBeDefined();
    });

    it("--done plan refuses an open question once, and the plan phase has no start check", async () => {
      const { PHASES } = await import("../src/phases.js");
      expect(PHASES.find((p) => p.name === "plan")?.done).toBeDefined();
      expect(PHASES.find((p) => p.name === "plan")?.start).toBeUndefined();
      const dir = makeRepo();
      commitPlan(dir, draft().replace("- Answer: A short name. The maintainer, 2026-11-19.", "- Answer: open"), PLAN);
      startRun(dir, ["ticket", "dependencies", "code-map", "questions"]);
      const result = await run(dir, "--done", "plan");
      expect(result.code).toBe(1);
      expect(result.stderr.split("Blocking question 2 (Which name) is still open.").length - 1).toBe(1);
    });

    {
      const BEFORE = ["ticket", "dependencies", "code-map", "questions", "plan", "build", "review", "independent-review"];
      const withReview = (text: string) => readyPlan().replace("Text of the review log.", text);
      const withHandOff = (text: string) => readyPlan().replace(/## Hand-off log\n[\s\S]*?\n## History/, `## Hand-off log\n\n${text}\n\n## History`);
      const goneLine = (section: string, word: string) =>
        `${section} names the commit \`${word}\`, which is on neither the branch nor \`main\`. Under \`## ${section}\`, replace \`${word}\` with the hash that the same commit has after the rebase, or delete it when the rebase dropped that commit. \`git log --oneline main..HEAD\` lists the commits of the branch.`;
      // The branch of the fixture holds one commit, then a rebase onto a new commit of main gives that commit a new hash.
      function rebasedRepo() {
        const dir = makeRepo();
        git(dir, "checkout", "-q", "-b", "gambitl/units");
        const old = commitFiles(dir, ["src/a.txt"], 1);
        git(dir, "checkout", "-q", "main");
        commitFiles(dir, ["src/base.txt"]);
        git(dir, "checkout", "-q", "gambitl/units");
        git(dir, "rebase", "-q", "main");
        return { dir, old, rebased: git(dir, "rev-parse", "HEAD") };
      }
      async function firstClose(dir: string, text: string) {
        commitPlan(dir, text, PLAN);
        startRun(dir, BEFORE);
        return run(dir, "--done", "update-branch");
      }
      async function closeAgain(dir: string, text: string) {
        commitPlan(dir, text, PLAN);
        return run(dir, "--done", "update-branch");
      }
      function expectRefused(dir: string, result: Awaited<ReturnType<typeof run>>) {
        expect(result.code).toBe(1);
        expect(result.stderr).toContain("cstack: the phase update-branch cannot be closed.");
        expect(readState(dir, RUN)?.phases["update-branch"]?.doneAt).toBeUndefined();
      }
      async function expectClosed(dir: string, text: string) {
        const result = await closeAgain(dir, text);
        expect(result.stderr).not.toContain("cannot be closed");
        expect(result.code).toBe(0);
        expect(readState(dir, RUN)?.phases["update-branch"]?.doneAt).toBeDefined();
      }

      it("--done update-branch refuses a commit of the Review log that a rebase replaced, and names the hash", async () => {
        const { dir, old, rebased } = rebasedRepo();
        const refused = await firstClose(dir, withReview(`Fixed in ${old.slice(0, 9)}.`));
        expectRefused(dir, refused);
        expect(refused.stderr).toContain(goneLine("Review log", old.slice(0, 9)));
        await expectClosed(dir, withReview(`Fixed in ${rebased.slice(0, 9)}.`));
      });

      it("--done update-branch refuses a commit of the Hand-off log that a rebase replaced", async () => {
        const { dir, old, rebased } = rebasedRepo();
        const refused = await firstClose(dir, withHandOff(`- 2026-11-18, executor: built ${old}.`));
        expectRefused(dir, refused);
        expect(refused.stderr).toContain(goneLine("Hand-off log", old));
        await expectClosed(dir, withHandOff(`- 2026-11-18, executor: built ${rebased}.`));
      });

      it("--done update-branch accepts the hash of a commit of the branch after the rebase", async () => {
        const { dir, old, rebased } = rebasedRepo();
        const refused = await firstClose(dir, withReview(`Fixed in ${rebased.slice(0, 9)}, not in ${old.slice(0, 9)}.`));
        expectRefused(dir, refused);
        expect(refused.stderr).toContain(goneLine("Review log", old.slice(0, 9)));
        expect(refused.stderr).not.toContain(rebased.slice(0, 9));
        await expectClosed(dir, withReview(`Fixed in ${rebased.slice(0, 9)}.`));
      });

      it("--done update-branch accepts the hash of a commit on the target branch", async () => {
        const { dir, old } = rebasedRepo();
        git(dir, "checkout", "-q", "main");
        const onTarget = commitFiles(dir, ["src/c.txt"]);
        git(dir, "checkout", "-q", "gambitl/units");
        const refused = await firstClose(dir, withReview(`Fixed in ${onTarget.slice(0, 9)}, not in ${old.slice(0, 9)}.`));
        expectRefused(dir, refused);
        expect(refused.stderr).toContain(goneLine("Review log", old.slice(0, 9)));
        expect(refused.stderr).not.toContain(onTarget.slice(0, 9));
        await expectClosed(dir, withReview(`Fixed in ${onTarget.slice(0, 9)}.`));
      });

      it("--done update-branch ignores a hexadecimal word that names no commit, such as a colour code", async () => {
        const { dir, old, rebased } = rebasedRepo();
        const refused = await firstClose(dir, withReview(`The colour is #ffaa0099, fixed in ${rebased.slice(0, 9)}, not in ${old.slice(0, 9)}.`));
        expectRefused(dir, refused);
        expect(refused.stderr).toContain(goneLine("Review log", old.slice(0, 9)));
        expect(refused.stderr).not.toContain("ffaa0099");
        await expectClosed(dir, withReview(`The colour is #ffaa0099, fixed in ${rebased.slice(0, 9)}.`));
      });
    }

    it("--done of each executor phase records the close and prints the next guide in the same call", async () => {
      const dir = makeRepo();
      commitPlan(dir, readyPlan(), PLAN);
      startRun(dir, ["ticket", "dependencies", "code-map", "questions", "plan", "build"]);
      saveReport({ root: dir, run: RUN, planFile: PLAN }, { kind: "independent-review", text: "Nothing to change.", commit: git(dir, "rev-parse", "HEAD"), tests: "no test commands" }, new Date("2026-11-19T08:00:00.000Z"));
      const order: PhaseName[] = ["review", "independent-review", "update-branch", "document", "briefing", "after-build-questions", "ready"];
      for (let i = 0; i < order.length - 1; i++) {
        const result = await run(dir, "--done", order[i]!, "--run", RUN);
        expect(result.code).toBe(0);
        expect(readState(dir, RUN)?.phases[order[i]!]?.doneAt).toBeDefined();
        expect(markers(result.stdout)).toEqual([`marker-${order[i + 1]}`]);
      }
    });

    {
      const PASSED = { command: "true", exitCode: 0, timedOut: false, changed: [] as string[], output: "" };
      const SUBMIT = `cstack report submit independent-review --run ${RUN}`;
      const BEFORE = ["ticket", "dependencies", "code-map", "questions", "plan", "build", "review"];
      const TITLE = "cstack: the phase independent-review cannot be closed.";
      function setup(text = readyPlan()) {
        const dir = makeRepo();
        commitPlan(dir, text, PLAN);
        startRun(dir, BEFORE);
        return dir;
      }
      const save = (dir: string, tests: unknown, time: string, commit = git(dir, "rev-parse", "HEAD")) =>
        saveReport({ root: dir, run: RUN, planFile: PLAN }, { kind: "independent-review", text: "The reviewer changed nothing.", commit, tests: tests as never }, new Date(time));
      const closed = (dir: string) => readState(dir, RUN)?.phases["independent-review"]?.doneAt;

      it("--done independent-review refuses without a saved report of the reviewer, and names the command that saves one", async () => {
        const dir = setup();
        const result = await run(dir, "--done", "independent-review", "--run", RUN);
        expect(result.code).toBe(1);
        expect(result.stderr).toContain(TITLE);
        expect(result.stderr).toContain(`No report of the independent reviewer is saved. Pipe the text of its report into \`${SUBMIT}\`, which saves it and runs the whole test suite.`);
        expect(closed(dir)).toBeUndefined();
      });

      it("--done independent-review refuses a failing run of the reviewer, and prints the path of its newest saved report", async () => {
        const dir = setup();
        const path = save(dir, { ...PASSED, exitCode: 1 }, "2026-11-19T08:00:00.000Z");
        const result = await run(dir, "--done", "independent-review", "--run", RUN);
        expect(result.code).toBe(1);
        expect(result.stderr).toContain(`The test run of the newest report of the independent reviewer failed. Fix the cause, commit the fix, and submit the report again with \`${SUBMIT}\`.`);
        expect(result.stderr).toContain(`The newest report of the independent reviewer is saved in ${path}. Read it with the Read tool.`);
        expect(closed(dir)).toBeUndefined();
      });

      it("--done independent-review refuses a report of the reviewer whose tests never finished", async () => {
        const dir = setup();
        save(dir, undefined, "2026-11-19T08:00:00.000Z");
        const result = await run(dir, "--done", "independent-review", "--run", RUN);
        expect(result.code).toBe(1);
        expect(result.stderr).toContain(`The tests of the newest report of the independent reviewer never finished. Submit the report again with \`${SUBMIT}\`.`);
        expect(closed(dir)).toBeUndefined();
      });

      it("--done independent-review accepts a passing run of the reviewer followed by a commit of the plan file alone", async () => {
        const dir = setup();
        expect((await run(dir, "--done", "independent-review", "--run", RUN)).code).toBe(1);
        save(dir, PASSED, "2026-11-19T08:00:00.000Z");
        commitPlan(dir, readyPlan() + "\nA later note.\n", PLAN);
        const result = await run(dir, "--done", "independent-review", "--run", RUN);
        expect(result.code, result.stderr).toBe(0);
        expect(closed(dir)).toBeDefined();
      });

      it("--done independent-review refuses a passing run of the reviewer followed by a commit of code", async () => {
        const dir = setup();
        save(dir, PASSED, "2026-11-19T08:00:00.000Z");
        commitFiles(dir, ["src/x.ts"]);
        const result = await run(dir, "--done", "independent-review", "--run", RUN);
        expect(result.code).toBe(1);
        expect(result.stderr).toContain(`Files other than the plan file changed after the test run of the newest report of the independent reviewer: src/x.ts. Submit the report again with \`${SUBMIT}\`, so that the tests run on the current commit.`);
        expect(closed(dir)).toBeUndefined();
      });

      it("--done independent-review refuses a report of the reviewer whose commit git cannot read", async () => {
        const dir = setup();
        const commit = "0000000000000000000000000000000000000000";
        save(dir, PASSED, "2026-11-19T08:00:00.000Z", commit);
        const result = await run(dir, "--done", "independent-review", "--run", RUN);
        expect(result.code).toBe(1);
        expect(result.stderr).toContain(`cstack cannot read the commit \`${commit}\` of the newest report of the independent reviewer. Submit the report again with \`${SUBMIT}\`, so that the tests run on the current commit.`);
        expect(closed(dir)).toBeUndefined();
      });

      it("--done independent-review accepts a report saved without tests when the settings have no testCommands", async () => {
        const dir = setup();
        expect((await run(dir, "--done", "independent-review", "--run", RUN)).code).toBe(1);
        save(dir, "no test commands", "2026-11-19T08:00:00.000Z");
        commitPlan(dir, readyPlan() + "\nA later note.\n", PLAN);
        const result = await run(dir, "--done", "independent-review", "--run", RUN);
        expect(result.code, result.stderr).toBe(0);
        expect(closed(dir)).toBeDefined();
      });

      it("--done independent-review prints the path of the newest saved report when it refuses for the Review log alone", async () => {
        const dir = setup(readyPlan().replace("Independent review: none", ""));
        const path = save(dir, PASSED, "2026-11-19T08:00:00.000Z");
        const result = await run(dir, "--done", "independent-review", "--run", RUN);
        expect(result.code).toBe(1);
        expect(result.stderr).toContain("Review log has no line");
        expect(result.stderr).toContain(`The newest report of the independent reviewer is saved in ${path}. Read it with the Read tool.`);
        expect(closed(dir)).toBeUndefined();
      });
    }

    it("--done ready writes Status and the time and keeps every other byte", async () => {
      const dir = makeRepo();
      const crlf = readyPlan().replace(/\n/g, "\r\n");
      commitPlan(dir, crlf, PLAN);
      startRun(dir, [...FIRST_NINE, "document", "briefing", "after-build-questions"]);
      const result = await run(dir, "--done", "ready");
      expect(result.code).toBe(0);
      const after = planText(dir);
      expect(after).toMatch(new RegExp(`Ready for review at: ${OFFSET.source}\\r\\n`));
      expect(after).toContain("Status: ready for review\r\n");
      const normal = (t: string) => t.replace(/^(Status|Ready for review at):.*$/gm, "");
      expect(normal(after)).toBe(normal(crlf));
      expect(result.stdout).toBe("The next phase, retro, runs in the main conversation. Finish this guide, then submit your report.\n");
    });

    {
      const PLACEHOLDER =
        "<one entry per executor run, dated: what the run did and which report it returned. The user's answers go in \"Decisions\", not here.>";
      const EMPTY = "Hand-off log is not filled. Under `## Hand-off log`, write a dated entry that says what this executor run did and which report it returns. The section ends at `## History`, so an entry at the end of the file does not count.";
      const ENTRY = "- 2026-11-18, executor: built the units.";
      const SECOND = "- 2026-11-18, executor: wrote the notes.";
      const withLog = (body: string, tail = "") => {
        const text = readyPlan().replace(/## Hand-off log\n[\s\S]*?\n## History/, `## Hand-off log\n\n${body}\n\n## History`);
        return text + tail;
      };
      const lineOf = (text: string, needle: string) => text.split("\n").findIndex((l) => l === needle) + 1;
      async function closeWith(text: string) {
        const dir = makeRepo();
        commitPlan(dir, text, PLAN);
        startRun(dir, [...FIRST_NINE, "document", "briefing", "after-build-questions"]);
        const result = await run(dir, "--done", "ready");
        return { dir, result };
      }
      function expectRefused({ dir, result }: Awaited<ReturnType<typeof closeWith>>) {
        expect(result.code).toBe(1);
        expect(result.stderr).toContain("cstack: the phase ready cannot be closed.");
        expect(planText(dir)).toContain("Status: approved");
        expect(readState(dir, RUN)?.phases.ready?.doneAt).toBeUndefined();
      }

      it("--done ready refuses an empty Hand-off log, names the section, and closes once it holds an entry", async () => {
        const refused = await closeWith(withLog(""));
        expectRefused(refused);
        expect(refused.result.stderr).toContain(EMPTY);
        const closed = await closeWith(withLog(ENTRY));
        expect(closed.result.code).toBe(0);
        expect(planText(closed.dir)).toContain("Status: ready for review");
      });

      it("--done ready refuses a Hand-off log whose only entry sits at the end of the file, under History", async () => {
        const refused = await closeWith(withLog("", `\n${ENTRY}\n`));
        expectRefused(refused);
        expect(refused.result.stderr).toContain(EMPTY);
      });

      it("--done ready refuses a placeholder above a real entry and says to delete it", async () => {
        const text = withLog(`${PLACEHOLDER}\n${ENTRY}`);
        const refused = await closeWith(text);
        expectRefused(refused);
        const line = lineOf(text, PLACEHOLDER);
        expect(refused.result.stderr).toContain(`Hand-off log still holds a placeholder at line ${line}. Delete that line, which starts with \`<\`.`);
        expect(refused.result.stderr).not.toContain("Hand-off log is not filled.");
      });

      it("--done ready refuses a placeholder below the real entries", async () => {
        const text = withLog(`${ENTRY}\n${SECOND}\n${PLACEHOLDER}`);
        const refused = await closeWith(text);
        expectRefused(refused);
        const line = lineOf(text, PLACEHOLDER);
        expect(refused.result.stderr).toContain(`Hand-off log still holds a placeholder at line ${line}. Delete that line, which starts with \`<\`.`);
        expect(refused.result.stderr).not.toContain("Hand-off log is not filled.");
      });

      it("--done ready refuses a Hand-off log that holds only the placeholder", async () => {
        const text = withLog(PLACEHOLDER);
        const refused = await closeWith(text);
        expectRefused(refused);
        const line = lineOf(text, PLACEHOLDER);
        const stderr = refused.result.stderr;
        expect(stderr).toContain(EMPTY);
        expect(stderr).toContain(`Hand-off log still holds a placeholder at line ${line}. Delete that line, which starts with \`<\`.`);
        expect(stderr.indexOf(EMPTY)).toBeLessThan(stderr.indexOf("still holds a placeholder"));
      });
    }

    it("--done ready names retro when retro was done earlier", async () => {
      const dir = makeRepo();
      commitPlan(dir, readyPlan(), PLAN);
      startRun(dir, [...FIRST_NINE, "document", "briefing", "after-build-questions", "retro"], "2026-11-19T06:00:00.000Z");
      const result = await run(dir, "--done", "ready");
      expect(result.stdout).toContain("The next phase, retro, runs in the main conversation.");
    });

    it("--done retro hands over to publish when ready is done, and stops otherwise", async () => {
      const dir = makeRepo();
      commitPlan(dir, readyPlan(), PLAN);
      startRun(dir, [...FIRST_NINE, "document", "briefing", "after-build-questions", "ready"], "2026-11-19T06:00:00.000Z");
      const result = await run(dir, "--done", "retro");
      expect(result.code).toBe(0);
      expect(result.stdout).toBe("The next phase, publish, runs in the executor. Launch the executor with the run name and the plan file path.\n");
      const dir2 = makeRepo();
      commitPlan(dir2, readyPlan(), PLAN);
      startRun(dir2, ["ticket", "dependencies", "code-map", "questions", "plan"]);
      const stopped = await run(dir2, "--done", "retro");
      expect(stopped.code).toBe(0);
      expect(stopped.stdout).toBe("The run stopped. Run cstack next later to resume it.\n");
    });

    it("--done publish says that the run is finished", async () => {
      const dir = makeRepo();
      commitPlan(dir, readyPlan(), PLAN);
      startRun(dir, [...FIRST_NINE, "document", "briefing", "after-build-questions", "ready"], "2026-11-19T06:00:00.000Z");
      markDone(dir, RUN, "retro", new Date("2026-11-19T07:00:00.000Z"));
      const result = await run(dir, "--done", "publish");
      expect(result.code).toBe(0);
      expect(result.stdout).toBe("The run is finished. Submit your published report with cstack report submit published --run 1.\n");
    });

    it("--done publish removes the run file of the worktree and keeps the run folder, but a run that stops at the retrospective keeps it", async () => {
      const dir = makeRepo();
      commitPlan(dir, readyPlan(), PLAN);
      startRun(dir, [...FIRST_NINE, "document", "briefing", "after-build-questions", "ready"], "2026-11-19T06:00:00.000Z");
      markDone(dir, RUN, "retro", new Date("2026-11-19T07:00:00.000Z"));
      expect(existsSync(currentRunPath(dir))).toBe(true);
      const result = await run(dir, "--done", "publish");
      expect(result.code).toBe(0);
      expect(existsSync(currentRunPath(dir))).toBe(false);
      expect(existsSync(join(runFolder(dir, RUN), "state.json"))).toBe(true);
      const dir2 = makeRepo();
      commitPlan(dir2, readyPlan(), PLAN);
      startRun(dir2, ["ticket", "dependencies", "code-map", "questions", "plan"]);
      const stopped = await run(dir2, "--done", "retro");
      expect(stopped.stdout).toContain("The run stopped.");
      expect(existsSync(currentRunPath(dir2))).toBe(true);
    });

    it("cstack next without --done removes the run file of a finished run", async () => {
      const dir = makeRepo();
      commitPlan(dir, readyPlan(), PLAN);
      startRun(dir, [...FIRST_NINE, "document", "briefing", "after-build-questions", "ready"], "2026-11-19T06:00:00.000Z");
      markDone(dir, RUN, "retro", new Date("2026-11-19T07:00:00.000Z"));
      markDone(dir, RUN, "publish", new Date("2026-11-19T07:00:00.000Z"));
      const result = await run(dir);
      expect(result.code).toBe(0);
      expect(result.stdout).toBe("Run: docs/plans/x.md. The run is finished.\n");
      expect(existsSync(currentRunPath(dir))).toBe(false);
    });

    it("--done retro prints the digest notice with ten retros and none with nine", async () => {
      for (const [count, expected] of [[10, true], [9, false]] as const) {
        const dir = makeRepo();
        commitPlan(dir, readyPlan(), PLAN);
        mkdirSync(join(dir, "docs/retros/reviewed"), { recursive: true });
        for (let i = 0; i < count; i++) writeFileSync(join(dir, `docs/retros/r${i}.md`), "x\n");
        writeFileSync(join(dir, "docs/retros/notes.txt"), "x\n");
        for (let i = 0; i < 3; i++) writeFileSync(join(dir, `docs/retros/reviewed/o${i}.md`), "x\n");
        startRun(dir, ["ticket", "dependencies", "code-map", "questions", "plan"]);
        const result = await run(dir, "--done", "retro");
        expect(result.stdout.includes("## Digest due")).toBe(expected);
        if (expected) {
          expect(result.stdout).toContain("10 retrospectives are waiting in docs/retros/.");
          expect(result.stdout).toContain("Run the digest-retros skill in a fresh session.");
          expect(result.stdout.endsWith("fresh session.\n")).toBe(true);
        }
      }
    });

    const REFUSAL_ITEMS = [
      "The hook of the resolve-issue plugin has not run in this run, so nothing guards the build.",
      "Stop and tell the user. Only the user can turn the hook on, so never write its trace or start it yourself.",
      "Check four things. First, run cstack skills install, then start a new Claude Code session, because Claude Code reads its hooks when a session starts.",
      "Second, the managed setting allowManagedHooksOnly blocks the hooks of plugins, unless the managed settings force-enable this plugin, probably under the name resolve-issue@skills-dir.",
      "Third, the hook needs Claude Code 2.1.295 or later.",
      "Fourth, disableAllHooks: true in any settings file of Claude Code turns off every hook.",
      "Then run the same cstack next command again.",
    ];
    const WARNING =
      "cstack next: the hook of the resolve-issue plugin has not run in this run yet, so the build will not start. Tell the user now, so that they can turn the hook on before the plan is approved.\n";

    it("--done plan refuses to start the build without the trace of the hook, names the four things to check, and starts it once the trace exists", async () => {
      const dir = makeRepo();
      commitPlan(dir, draft(), PLAN);
      startRun(dir, ["ticket", "dependencies", "code-map", "questions"]);
      const refused = await run(dir, "--done", "plan");
      expect(refused.code).toBe(1);
      expect(refused.stdout).toBe("plan is done.\n");
      expect(refused.stderr).toContain(`cstack: the phase build cannot start.\n${REFUSAL_ITEMS.map((i) => `${i}\n`).join("")}`);
      writeTrace(dir);
      const started = await run(dir, "--done", "plan");
      expect(started.code).toBe(0);
      expect(started.stdout).toContain("The next phase, build, runs in the executor.");
    });

    it("refuses --phase build and --done build without the trace of the hook", async () => {
      const dir = makeRepo();
      commitPlan(dir, fixture("approved.md"), PLAN);
      begin(dir);
      const phase = await run(dir, "--phase", "build");
      expect(phase.code).toBe(1);
      expect(phase.stderr).toContain(REFUSAL_ITEMS[0]);
      const done = await run(dir, "--done", "build");
      expect(done.code).toBe(1);
      expect(done.stderr).toContain(REFUSAL_ITEMS[0]);
      writeTrace(dir);
      const started = await run(dir, "--phase", "build");
      expect(started.code).toBe(0);
      expect(markers(started.stdout)).toEqual(["marker-build"]);
    });

    it("warns from the phase after the ticket while the trace of the hook is missing, and keeps the exit code", async () => {
      const dir = makeRepo();
      commitPlan(dir, draft(), PLAN);
      const ticket = await run(dir, "--done", "ticket", "--run", "#1", "--plan", PLAN);
      expect(ticket.stderr).not.toContain(WARNING);
      const dependencies = await run(dir, "--done", "dependencies");
      expect(dependencies.code).toBe(0);
      expect(dependencies.stderr).toContain(WARNING);
      writeTrace(dir);
      const codeMap = await run(dir, "--done", "code-map");
      expect(codeMap.code).toBe(0);
      expect(codeMap.stderr).not.toContain(WARNING);
    });

    it("a linked worktree joins the run with --run and marks build done for the main worktree", async () => {
      const dir = makeRepo();
      commitPlan(dir, fixture("approved.md"), PLAN);
      begin(dir);
      const wt = join(dir, "..", `wt-${Date.now()}`);
      writeTrace(dir);
      git(dir, "worktree", "add", "-b", "feature", wt);
      commitFiles(wt, ["src/a1.ts"], 1);
      commitFiles(wt, ["docs/x.md"], 2);
      const result = await run(wt, "--done", "build", "--run", RUN);
      expect(result.code).toBe(0);
      expect(readState(dir, RUN)?.phases.build?.doneAt).toBe("2026-11-19T09:00:00.000Z");
    });

    it("changes only the header lines of the plan file across the whole sequence", async () => {
      const dir = makeRepo();
      commitPlan(dir, draft(), PLAN);
      await run(dir, "--done", "ticket", "--run", "#1", "--plan", PLAN);
      for (const name of ["dependencies", "code-map", "questions", "plan"]) await run(dir, "--done", name);
      expect(git(dir, "status", "--porcelain")).toBe(`M ${PLAN}`);
      const changed = git(dir, "diff", "-U0").split("\n").filter((l) => /^[+-][^+-]/.test(l));
      expect(changed.length).toBeGreaterThan(0);
      for (const line of changed) expect(line).toMatch(/^[+-](Written by|Approved at):/);
    });
  });
});

describe("cstack next starts a run named after its ticket", () => {
  const PLAN = "docs/plans/x.md";
  const folderEntries = (dir: string) => existsSync(join(dir, ".git", "cstack")) ? "cstack" : "none";

  it("starts the run 245 with the plan path and the ticket key in its state", async () => {
    const dir = makeRepo();
    commitPlan(dir, fixture("approved.md"), PLAN);
    writeTrace(dir, "245");
    const result = await run(dir, "--done", "ticket", "--run", "#245", "--plan", PLAN);
    expect(result.code).toBe(0);
    const state = readState(dir, "245");
    expect(state?.run).toBe("245");
    expect(state?.ticket).toBe("#245");
    expect(state?.plan).toBe(PLAN);
    expect(readFileSync(currentRunPath(dir), "utf8")).toBe("245\n");
  });

  it("refuses --done ticket without --run with exit code 2", async () => {
    const dir = makeRepo();
    commitPlan(dir, fixture("approved.md"), PLAN);
    const result = await run(dir, "--done", "ticket", "--plan", PLAN);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("--done ticket needs --run <key> and --plan <file>");
  });

  it("refuses --plan without --done ticket with exit code 2", async () => {
    const dir = makeRepo();
    commitPlan(dir, fixture("approved.md"), PLAN);
    const result = await run(dir, "--plan", PLAN);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain("--plan works only with --done ticket");
    expect(folderEntries(dir)).toBe("none");
  });

  it("refuses the run name ../hooks with exit code 3 and writes no file", async () => {
    const dir = makeRepo();
    commitPlan(dir, fixture("approved.md"), PLAN);
    const result = await run(dir, "--done", "ticket", "--run", "../hooks", "--plan", PLAN);
    expect(result.code).toBe(3);
    expect(result.stderr).toContain("is not a usable run name");
    expect(folderEntries(dir)).toBe("none");
  });

  it("refuses a second start with another plan file, with exit code 1, and changes no file", async () => {
    const dir = makeRepo();
    commitPlan(dir, fixture("approved.md"), PLAN);
    commitPlan(dir, fixture("approved.md"), "docs/plans/y.md");
    await run(dir, "--done", "ticket", "--run", "#245", "--plan", PLAN);
    const before = readFileSync(join(runFolder(dir, "245"), "state.json"), "utf8");
    const result = await run(dir, "--done", "ticket", "--run", "#245", "--plan", "docs/plans/y.md");
    expect(result.code).toBe(1);
    expect(result.stderr).toContain(
      `cstack: the run 245 already exists, and its state names the plan file ${PLAN}, not docs/plans/y.md. Nothing was written. Resume that run with cstack next --run 245, or delete its folder ${runFolder(dir, "245")} yourself to start again.`,
    );
    expect(readFileSync(join(runFolder(dir, "245"), "state.json"), "utf8")).toBe(before);
  });

  it("keeps the run on a second start with the same plan file", async () => {
    const dir = makeRepo();
    commitPlan(dir, fixture("approved.md"), PLAN);
    writeTrace(dir, "245");
    await run(dir, "--done", "ticket", "--run", "#245", "--plan", PLAN);
    const before = readFileSync(join(runFolder(dir, "245"), "state.json"), "utf8");
    const again = await run(dir, "--done", "ticket", "--run", "245", "--plan", PLAN);
    expect(again.code).toBe(0);
    expect(readFileSync(join(runFolder(dir, "245"), "state.json"), "utf8")).toBe(before);
  });
});
