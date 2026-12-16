import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { beforeAll, describe, expect, it } from "vitest";
import { readStdin, reportSubmit } from "../src/commands/report-submit.js";
import {
  checkReport,
  lastAcceptedDoneReportAt,
  saveReport,
} from "../src/report/reports.js";
import { readPlan } from "../src/plan/read.js";
import { createRun, runFolder } from "../src/run-state.js";
import { collect, commitFiles, commitPlan, git, makeRepo } from "./helpers/plan-repo.js";

const full = readFileSync(new URL("./fixtures/plans/full.md", import.meta.url), "utf8");
const PLAN = "docs/plans/full.md";
const RUN = "10";

const ALL_UNITS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const PREPARED_UNITS = [ALL_UNITS, ALL_UNITS.filter((unit) => unit !== 3), []];
const prepared = new Map<string, string>();

// WHY: the hook builds three git repositories at once, and a timeout of the hook would fail every case of the file together.
beforeAll(() => {
  for (const units of PREPARED_UNITS) {
    const dir = makeRepo();
    git(dir, "checkout", "-b", "feature");
    for (const unit of units) commitFiles(dir, [`src/u${unit}.ts`], unit);
    prepared.set(units.join(","), dir);
  }
}, 60_000);

/**
 * A copy of a prepared repository on the feature branch, with a commit for each given unit.
 * The plan is committed last, on the feature branch.
 */
function setup(options: { text?: string; units?: number[] } = {}) {
  const units = options.units ?? ALL_UNITS;
  const source = prepared.get(units.join(","));
  if (source === undefined) throw new Error(`No repository is prepared for the units [${units.join(", ")}]`);
  const dir = mkdtempSync(join(tmpdir(), "cstack-plan-"));
  cpSync(source, dir, { recursive: true });
  commitPlan(dir, options.text ?? full);
  createRun(dir, RUN, "#10", PLAN, readPlan(options.text ?? full));
  return { dir, where: { root: dir, run: RUN, planFile: PLAN } };
}

const done = { kind: "done", text: "" } as const;
const joined = (reasons: string[]) => reasons.join("\n");

describe("checkReport, executor done", () => {
  it("accepts a clean and complete repository", () => {
    const { where } = setup();
    expect(checkReport(done, where)).toEqual([]);
  });

  it("names the Briefing section when it holds only its placeholder", () => {
    const text = full.replace("The build is done. Every unit has its commit.", "<what was built>");
    const { where } = setup({ text });
    const reasons = checkReport(done, where);
    expect(joined(reasons)).toContain("Briefing");
  });

  it("names a unit without a commit, and gives both reasons when both fail", () => {
    const { where } = setup({ units: [1, 2, 4, 5, 6, 7, 8, 9, 10] });
    expect(joined(checkReport(done, where))).toContain("Unit 3");
    const text = full.replace("The build is done. Every unit has its commit.", "<what was built>");
    const both = setup({ text, units: [1, 2, 4, 5, 6, 7, 8, 9, 10] });
    const reasons = joined(checkReport(done, both.where));
    expect(reasons).toContain("Briefing");
    expect(reasons).toContain("Unit 3");
  });

  it("accepts a blocked unit with no commit", () => {
    const text = full.replace("- Depends on: 2\n", "- Depends on: 2\n- Blocked: waits for a decision\n");
    const { where } = setup({ text, units: [1, 2, 4, 5, 6, 7, 8, 9, 10] });
    expect(checkReport(done, where)).toEqual([]);
  });

  it("refuses an open blocking question", () => {
    const text = full.replace("- Answer: Yes, long. The maintainer, 2026-11-18.", "- Answer: open");
    const { where } = setup({ text });
    expect(joined(checkReport(done, where))).toContain("Blocking question 1");
  });

  it("refuses Ready for review at: not yet", () => {
    const text = full.replace("Ready for review at: 2026-11-18T18:05:40+01:00", "Ready for review at: not yet");
    const { where } = setup({ text });
    expect(joined(checkReport(done, where))).toContain("Ready for review at");
  });

  it("refuses an uncommitted change to the plan file", () => {
    const { dir, where } = setup();
    writeFileSync(join(dir, PLAN), `${full}\nmore\n`);
    expect(joined(checkReport(done, where))).toContain(PLAN);
  });

  it("refuses a staged change and an untracked plan file", () => {
    const { dir, where } = setup();
    writeFileSync(join(dir, PLAN), `${full}\nmore\n`);
    git(dir, "add", PLAN);
    expect(joined(checkReport(done, where))).toContain(PLAN);
    git(dir, "reset", "--hard");
    writeFileSync(join(dir, "docs/plans/other.md"), "x\n");
    expect(joined(checkReport(done, where))).toContain("docs/plans/other.md");
  });

  it("refuses an untracked file elsewhere, but not an ignored one", () => {
    const { dir, where } = setup();
    writeFileSync(join(dir, "scratch.txt"), "x\n");
    expect(joined(checkReport(done, where))).toContain("scratch.txt");
    git(dir, "reset", "--hard");
    git(dir, "clean", "-fd");
    writeFileSync(join(dir, ".gitignore"), "ignored.txt\n");
    git(dir, "add", ".gitignore");
    git(dir, "commit", "-m", "chore: ignore");
    writeFileSync(join(dir, "ignored.txt"), "x\n");
    expect(checkReport(done, where)).toEqual([]);
  });
});

describe("checkReport, other kinds", () => {
  it("refuses the kind complete and lists the allowed kinds", () => {
    const { where } = setup();
    const reason = joined(checkReport({ kind: "complete", text: "" }, where));
    for (const kind of ["done", "needs-decision", "failed", "published"]) expect(reason).toContain(kind);
  });

  it("refuses needs-decision and failed with a blank text", () => {
    const { where } = setup();
    for (const kind of ["needs-decision", "failed"]) {
      expect(checkReport({ kind, text: "" }, where)).not.toEqual([]);
      expect(checkReport({ kind, text: " \n " }, where)).not.toEqual([]);
      expect(checkReport({ kind, text: "Why." }, where)).toEqual([]);
    }
  });

  it("refuses an unknown kind, lists the five kinds and names no role", async () => {
    const { checkReport: check } = await import("../src/report/reports.js");
    const { where } = setup();
    const reason = joined(check({ kind: "complete", text: "" }, where));
    for (const kind of ["done", "needs-decision", "failed", "published", "independent-review"]) expect(reason).toContain(kind);
    expect(reason).not.toContain("role");
  });

  it("checks published against publish.json and HEAD", () => {
    const { dir, where } = setup();
    const published = { kind: "published", text: "" } as const;
    expect(checkReport(published, where)).not.toEqual([]);
    const head = git(dir, "rev-parse", "HEAD");
    const file = join(runFolder(dir, RUN), "publish.json");
    mkdirSync(runFolder(dir, RUN), { recursive: true });
    writeFileSync(file, JSON.stringify({ pullRequest: "https://example.com/pr/1", pushes: [{ commit: "0".repeat(40), time: "2026-11-18T10:00:00Z" }] }));
    expect(checkReport(published, where)).not.toEqual([]);
    writeFileSync(file, JSON.stringify({ pullRequest: "", pushes: [{ commit: head, time: "2026-11-18T10:00:00Z" }] }));
    expect(checkReport(published, where)).not.toEqual([]);
    writeFileSync(file, JSON.stringify({ pullRequest: "https://example.com/pr/1", pushes: [{ commit: head, time: "2026-11-18T10:00:00Z" }] }));
    expect(checkReport(published, where)).toEqual([]);
    writeFileSync(file, "not json");
    expect(() => checkReport(published, where)).toThrow(/JSON/);
  });
});

describe("saving and reading reports", () => {
  const at = new Date("2026-11-18T10:15:30.123Z");

  it("never replaces a report saved at the same time", () => {
    const { dir, where } = setup();
    saveReport(where, { kind: "done", text: "a" }, at);
    saveReport(where, { kind: "done", text: "b" }, at);
    expect(readdirSync(join(runFolder(dir, RUN), "reports")).filter((n) => n.endsWith(".json"))).toHaveLength(2);
    const folder = join(runFolder(dir, RUN), "reports");
    const texts = readdirSync(folder)
      .filter((n) => n.endsWith(".json"))
      .map((n) => JSON.parse(readFileSync(join(folder, n), "utf8")).text)
      .sort();
    expect(texts).toEqual(["a", "b"]);
  });

  it("returns the time of the latest done report", () => {
    const { where } = setup();
    expect(lastAcceptedDoneReportAt(where)).toBeUndefined();
    saveReport(where, { kind: "done", text: "" }, new Date("2026-11-18T10:00:00Z"));
    saveReport(where, { kind: "failed", text: "x" }, new Date("2026-11-18T12:00:00Z"));
    saveReport(where, { kind: "done", text: "" }, new Date("2026-11-18T11:00:00Z"));
    expect(lastAcceptedDoneReportAt(where)).toBe("2026-11-18T11:00:00.000Z");
  });
});

describe("the newest report of the independent reviewer", () => {
  const run = (exitCode: number) => ({ command: "all", exitCode, timedOut: false, changed: [], output: "" });
  const newest = async (where: { root: string; run: string; planFile: string }) =>
    (await import("../src/report/reports.js")).newestReviewerReport(where);

  it("gives nothing when no report of the reviewer is saved, and leaves out the reports of the executor", async () => {
    const { where } = setup();
    saveReport(where, { kind: "done", text: "x" }, new Date("2026-11-18T10:00:00Z"));
    expect(await newest(where)).toBeUndefined();
    saveReport(where, { kind: "independent-review", text: "review" }, new Date("2026-11-18T11:00:00Z"));
    expect((await newest(where))?.report.text).toBe("review");
  });

  it("gives the newest record by its time, and prefers a record with a test run at the same time", async () => {
    const { where } = setup();
    saveReport(where, { kind: "independent-review", text: "first", tests: run(0) }, new Date("2026-11-18T10:00:00Z"));
    saveReport(where, { kind: "independent-review", text: "second", tests: run(1) }, new Date("2026-11-18T11:00:00Z"));
    expect((await newest(where))?.report.text).toBe("second");
    const same = new Date("2026-11-18T12:00:00Z");
    saveReport(where, { kind: "independent-review", text: "bare" }, same);
    saveReport(where, { kind: "independent-review", text: "tested", tests: run(0) }, same);
    saveReport(where, { kind: "independent-review", text: "bare again" }, same);
    expect((await newest(where))?.report.text).toBe("tested");
  });

  it("lists the files other than the plan file that changed between the commit of the record and HEAD", async () => {
    const { dir, where } = setup();
    const commit = git(dir, "rev-parse", "HEAD");
    saveReport(where, { kind: "independent-review", text: "r", commit }, new Date("2026-11-18T10:00:00Z"));
    expect((await newest(where))?.changedSince).toEqual([]);
    commitPlan(dir, `${full}\nmore\n`);
    expect((await newest(where))?.changedSince).toEqual([]);
    commitFiles(dir, ["src/x.ts"]);
    expect((await newest(where))?.changedSince).toEqual(["src/x.ts"]);
  });

  it("gives no list of files when git cannot read the commit of the record", async () => {
    const { where } = setup();
    const save = (commit: string, minute: number) =>
      saveReport(where, { kind: "independent-review", text: commit, commit }, new Date(`2026-11-18T10:0${minute}:00Z`));
    save("0".repeat(40), 0);
    const missing = await newest(where);
    expect(missing?.report.commit).toBe("0".repeat(40));
    expect(missing?.changedSince).toBeUndefined();
    save("HEAD", 1);
    const word = await newest(where);
    expect(word?.report.commit).toBe("HEAD");
    expect(word?.changedSince).toBeUndefined();
  });
});

describe("cstack report submit", () => {
  const submit = async (kind: string, dir: string, input: Buffer | undefined, extra: string[] = []) => {
    const { out, io } = collect();
    const code = await reportSubmit([kind, "--run", RUN, ...extra], io, { cwd: dir, readInput: async () => input });
    return { code, ...out };
  };

  it("refuses done when the Briefing holds only its placeholder", async () => {
    const text = full.replace("The build is done. Every unit has its commit.", "<what was built>");
    const { dir } = setup({ text });
    const r = await submit("done", dir, Buffer.from(""));
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("Briefing");
  });

  it("refuses an unknown kind and lists the four kinds", async () => {
    const { dir } = setup();
    const r = await submit("complete", dir, Buffer.from("x"));
    expect(r.code).toBe(1);
    for (const kind of ["done", "needs-decision", "failed", "published"]) expect(r.stderr).toContain(kind);
  });

  it("refuses more than 64 KB of input and stops reading the stream early", async () => {
    const { dir } = setup();
    const big = await submit("failed", dir, Buffer.alloc(300_000, "a"));
    expect(big.code).toBe(1);
    expect(big.stderr).toBe("The report text is more than 65536 bytes, which is the limit.\n");
    let pulled = 0;
    const stream = new Readable({
      read() {
        pulled++;
        this.push(Buffer.alloc(16_384, "a"));
      },
    });
    const input = await readStdin(stream);
    expect(input!.length).toBeGreaterThan(65_536);
    expect(pulled).toBeLessThan(20);
    stream.destroy();
  });

  it("refuses an empty needs-decision, a text over 65536 bytes and invalid UTF-8", async () => {
    const { dir } = setup();
    expect((await submit("needs-decision", dir, Buffer.from(""))).code).toBe(1);
    expect((await submit("failed", dir, Buffer.alloc(65537, "a"))).code).toBe(1);
    expect((await submit("failed", dir, Buffer.alloc(65536, "a"))).code).toBe(0);
    expect((await submit("failed", dir, Buffer.from([0xff, 0xfe, 0x41]))).code).toBe(1);
  });

  it("exits with 2 for --plan, which this command no longer takes", async () => {
    const { dir } = setup();
    const { io, out } = collect();
    expect(await reportSubmit(["done", "--plan", PLAN], io, { cwd: dir, readInput: async () => Buffer.from("x") })).toBe(2);
    expect(out.stderr).toContain("Usage: cstack report submit <kind> [--run <name>]");
  });

  it("exits with 2 when there is no input, and on an unknown flag or a missing kind", async () => {
    const { dir } = setup();
    expect((await submit("done", dir, undefined)).code).toBe(2);
    expect((await submit("done", dir, Buffer.from(""), ["--nope"])).code).toBe(2);
    const { io } = collect();
    expect(await reportSubmit(["--run", RUN], io, { cwd: dir, readInput: async () => Buffer.from("") })).toBe(2);
  });

  it("accepts a report and saves it", async () => {
    const { dir } = setup();
    const r = await submit("done", dir, Buffer.from("all good\n"));
    expect(r.code).toBe(0);
    expect(r.stdout.trim().split("\n")).toHaveLength(1);
    expect(readdirSync(join(runFolder(dir, RUN), "reports"))).toHaveLength(1);
  });

  it("saves shell text byte for byte and runs nothing", async () => {
    const { dir } = setup();
    const text = "$(touch pwned) `touch pwned` ; rm -rf ~\n";
    expect((await submit("done", dir, Buffer.from(text))).code).toBe(0);
    const folder = join(runFolder(dir, RUN), "reports");
    const [name] = readdirSync(folder);
    expect(JSON.parse(readFileSync(join(folder, name), "utf8")).text).toBe(text);
    expect(existsSync(join(dir, "pwned"))).toBe(false);
    expect(existsSync(join(process.cwd(), "pwned"))).toBe(false);
  });
});

describe("cstack report submit independent-review", () => {
  const withTests = (dir: string, command: string | undefined) => {
    mkdirSync(join(dir, ".cstack"), { recursive: true });
    const settings = command === undefined ? { version: 1 } : { version: 1, testCommands: { all: command } };
    writeFileSync(join(dir, ".cstack", "settings.json"), JSON.stringify(settings));
    git(dir, "add", ".cstack/settings.json");
    git(dir, "commit", "-m", "chore: settings");
  };
  const submit = async (dir: string, extra: { testTimeoutMs?: number } = {}) => {
    const { out, io } = collect();
    const code = await reportSubmit(["independent-review", "--run", RUN], io, {
      cwd: dir,
      readInput: async () => Buffer.from("The review text.\n"),
      ...extra,
    });
    return { code, ...out };
  };
  const records = (dir: string) => {
    const folder = join(runFolder(dir, RUN), "reports");
    if (!existsSync(folder)) return [];
    return readdirSync(folder)
      .filter((name) => name.endsWith("-independent-review.json"))
      .sort()
      .map((name) => ({ path: join(folder, name), ...JSON.parse(readFileSync(join(folder, name), "utf8")) }));
  };

  it("saves the report and a passing run with the hash of HEAD, and prints the path of the saved file", async () => {
    const { dir } = setup();
    withTests(dir, "true");
    const r = await submit(dir);
    expect(r.code).toBe(0);
    const saved = records(dir);
    expect(saved).toHaveLength(2);
    const head = git(dir, "rev-parse", "HEAD");
    expect(saved[0].commit).toBe(head);
    expect(saved[0].text).toBe("The review text.\n");
    expect(saved[1].commit).toBe(head);
    expect(saved[1].tests.exitCode).toBe(0);
    expect(saved[1].tests.timedOut).toBe(false);
    expect(saved[1].tests.changed).toEqual([]);
    expect(r.stdout).toContain(saved[1].path);
  });

  it("saves the report and the failing run, and exits with 1 when the tests fail", async () => {
    const { dir } = setup();
    withTests(dir, "false");
    const r = await submit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("The tests failed with exit code 1.");
    const saved = records(dir);
    expect(saved).toHaveLength(2);
    expect(saved[1].tests.exitCode).toBe(1);
    expect(r.stderr).toContain(saved[1].path);
  });

  it("saves the report text before the tests start", async () => {
    const { dir } = setup();
    const folder = join(runFolder(dir, RUN), "reports");
    withTests(dir, `ls '${folder}' | grep -q -- '-independent-review[.]json$'`);
    const r = await submit(dir);
    expect(r.code).toBe(0);
    expect(records(dir)).toHaveLength(2);
  });

  it("counts a run that reaches the time limit as a failing run", async () => {
    const { dir } = setup();
    withTests(dir, "sleep 5");
    const r = await submit(dir, { testTimeoutMs: 200 });
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("The tests did not end within the time limit, so cstack stopped them.");
    const saved = records(dir);
    expect(saved[1].tests.timedOut).toBe(true);
    expect(saved[1].tests.exitCode).toBeNull();
  });

  it("saves the report alone and says so when the settings have no testCommands", async () => {
    const { dir } = setup();
    withTests(dir, undefined);
    const r = await submit(dir);
    expect(r.code).toBe(0);
    const saved = records(dir);
    expect(saved).toHaveLength(1);
    expect(saved[0].tests).toBe("no test commands");
    expect(r.stdout).toContain("The tests did not run because .cstack/settings.json has no testCommands.");
    expect(r.stdout).toContain(saved[0].path);
  });

  it("refuses a change other than the plan file before any test, saves nothing, and accepts a change of the plan file alone", async () => {
    const { dir } = setup();
    const outside = mkdtempSync(join(tmpdir(), "cstack-outside-"));
    const marker = join(outside, "ran");
    withTests(dir, `touch '${marker}'`);
    writeFileSync(join(dir, "src", "extra.ts"), "export {};\n");
    const refused = await submit(dir);
    expect(refused.code).toBe(1);
    expect(refused.stderr).toContain("src/extra.ts");
    expect(refused.stderr).toContain("Commit them, then submit the report again. Nothing was saved.");
    expect(records(dir)).toEqual([]);
    expect(existsSync(marker)).toBe(false);
    rmSync(join(dir, "src", "extra.ts"));
    writeFileSync(join(dir, PLAN), `${readFileSync(join(dir, PLAN), "utf8")}\nA note.\n`);
    const accepted = await submit(dir);
    expect(accepted.code).toBe(0);
    expect(existsSync(marker)).toBe(true);
    expect(records(dir)).toHaveLength(2);
  });

  it("saves a run that changed a tracked file or added an untracked one as a failing run, and names the files", async () => {
    const { dir } = setup();
    withTests(dir, "echo x >> README.md && touch new.txt");
    const r = await submit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("The tests changed files that the commit does not hold: README.md, new.txt.");
    const saved = records(dir);
    expect(saved).toHaveLength(2);
    expect(saved[1].tests.exitCode).toBe(0);
    expect(saved[1].tests.changed).toEqual(["README.md", "new.txt"]);
  });

  it("refuses an empty report text and saves nothing", async () => {
    const { dir } = setup();
    withTests(dir, "true");
    const { out, io } = collect();
    const code = await reportSubmit(["independent-review", "--run", RUN], io, { cwd: dir, readInput: async () => Buffer.from(" \n ") });
    expect(code).toBe(1);
    expect(out.stderr).toContain("An independent-review report needs a text that is not empty.");
    expect(records(dir)).toEqual([]);
    expect(existsSync(join(runFolder(dir, RUN), "reports"))).toBe(false);
  });
});
