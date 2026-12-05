import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { matchMention } from "../src/manifest.js";
import { unitCommit } from "../src/commands/unit-commit.js";
import type { Io } from "../src/io.js";
import { readPlan } from "../src/plan/read.js";
import { unitFileHashes } from "../src/unit-test-runs.js";

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const git = (cwd: string, ...args: string[]) =>
  execFileSync(
    "git",
    ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args],
    { cwd, encoding: "utf8" },
  ).trim();

const approved = readFileSync(new URL("./fixtures/plans/approved.md", import.meta.url), "utf8");

interface U {
  files: string[];
  message?: string;
  test?: boolean;
  dependsOn?: number[];
  blocked?: string;
  /** The negative criteria that the unit names, each with the case `a case`. */
  negative?: number[];
}

function planText(units: U[]): string {
  const head = approved.slice(0, approved.indexOf("## Implementation units"));
  const tail = approved.slice(approved.indexOf("## Documentation duties"));
  const count = Math.max(0, ...units.flatMap((u) => u.negative ?? []));
  const criteria = count === 0 ? "none" : Array.from({ length: count }, (_, i) => `${i + 1}. Rule ${i + 1} must hold.`).join("\n");
  const body = units
    .map(
      (u, i) =>
        `### Unit ${i + 1}: Thing ${i + 1}\n- Files: ${u.files.map((f) => `\`${f}\``).join(", ")}\n${u.test ? `- Test: \`${u.files[0]}\`: a case.` : "- No test: prose only."}\n${(u.negative ?? []).map((k) => `- Negative criterion ${k}: a case.\n`).join("")}- Minimum code: Write it.\n- Refactor: None.\n- Commit message: \`${u.message ?? `feat(cli): add ${i + 1}`}\`\n- Depends on: ${u.dependsOn?.join(", ") ?? "none"}\n${u.blocked ? `- Blocked: ${u.blocked}\n` : ""}`,
    )
    .join("\n");
  const withCriteria = head.replace("## Negative criteria\n\nnone", `## Negative criteria\n\n${criteria}`);
  return `${withCriteria}## Implementation units\n\n${body}\n${tail}`;
}

function setup(units: U[]) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "cstack-commit-")));
  made.push(dir);
  git(dir, "init", "-b", "main");
  mkdirSync(join(dir, "src"));
  writeFileSync(join(dir, "src/old.ts"), "old");
  writeFileSync(join(dir, "start.txt"), "x");
  git(dir, "add", ".");
  git(dir, "commit", "-m", "chore: start");
  git(dir, "switch", "-c", "feature");
  writeFileSync(join(dir, "plan.md"), planText(units));
  git(dir, "add", "plan.md");
  git(dir, "commit", "-m", "docs: plan");
  return dir;
}

const write = (dir: string, file: string, text = "changed") => writeFileSync(join(dir, file), text);

async function commit(dir: string, n = "1", wait = 300, extra: string[] = []) {
  const out = { stdout: "", stderr: "" };
  const io: Io = { stdout: (t) => (out.stdout += t), stderr: (t) => (out.stderr += t) };
  const code = await unitCommit([n, ...extra, "--plan", "plan.md"], io, dir, wait);
  return { code, ...out };
}

// A passing run holds the hashes of the files of the unit at the moment it is saved.
// `hashes` replaces them, and "none" leaves them out, as an older cstack did.
function saveRun(dir: string, n: number, kind: "red" | "green", time: string, hashes?: Record<string, string | null> | "none") {
  const folder = join(dir, ".git/cstack/runs/plan/units", String(n));
  mkdirSync(folder, { recursive: true });
  if (time.startsWith("{")) return writeFileSync(join(folder, `${kind}.json`), time);
  const files = readPlan(readFileSync(join(dir, "plan.md"), "utf8")).units.find((u) => u.number === n)!.files;
  const unitFiles = kind === "green" && hashes !== "none" ? (hashes ?? unitFileHashes(dir, files)) : undefined;
  writeFileSync(join(folder, `${kind}.json`), JSON.stringify({ time, command: "t", exitCode: 0, commit: "x", testFile: "t", unitFiles }));
}

function saveBreak(dir: string, n: number, criterion: number, time: string) {
  const folder = join(dir, ".git/cstack/runs/plan/units", String(n));
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, `break-${criterion}.json`), JSON.stringify({ time, criterion, case: "a case" }));
}

const two: U[] = [{ files: ["src/a.ts"] }, { files: ["src/b.ts"] }];

describe("cstack unit commit", () => {
  const NEGATIVE_PROBLEM = (k: number) =>
    `Unit 1 names negative criterion ${k}, but no accepted break of it is newer than its saved passing run. Run \`cstack unit break 1 --criterion ${k} --patch <file>\` after \`cstack unit green 1\`.`;

  it("refuses a unit that names a negative criterion with no accepted break", async () => {
    const dir = setup([{ files: ["src/a.ts"], test: true, negative: [1, 2] }]);
    write(dir, "src/a.ts");
    saveRun(dir, 1, "red", "2026-01-01T00:00:00Z");
    saveRun(dir, 1, "green", "2026-01-01T00:01:00Z");
    saveBreak(dir, 1, 2, "2026-01-01T00:02:00Z");
    const r = await commit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(NEGATIVE_PROBLEM(1));
    expect(r.stderr).not.toContain(NEGATIVE_PROBLEM(2));
    expect(git(dir, "log", "-1", "--format=%s")).toBe("docs: plan");
  });

  it("lists the negative criterion with every other problem of the unit at once", async () => {
    const dir = setup([{ files: ["src/a.ts"], test: true, negative: [1] }]);
    {
      const r = await commit(dir);
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("no saved passing run");
      expect(r.stderr).toContain("no changed file");
      expect(r.stderr).toContain(NEGATIVE_PROBLEM(1));
    }
  });

  it("refuses a unit whose accepted break is older than its passing run", async () => {
    const dir = setup([{ files: ["src/a.ts"], test: true, negative: [1] }]);
    write(dir, "src/a.ts");
    saveRun(dir, 1, "red", "2026-01-01T00:00:00Z");
    saveRun(dir, 1, "green", "2026-01-01T00:02:00Z");
    saveBreak(dir, 1, 1, "2026-01-01T00:01:00Z");
    const r = await commit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(NEGATIVE_PROBLEM(1));
  });

  it("commits a unit whose accepted break is newer than its passing run", async () => {
    const dir = setup([{ files: ["src/a.ts"], test: true, negative: [1] }]);
    write(dir, "src/a.ts");
    saveRun(dir, 1, "red", "2026-01-01T00:00:00Z");
    saveRun(dir, 1, "green", "2026-01-01T00:01:00Z");
    saveBreak(dir, 1, 1, "2026-01-01T00:02:00Z");
    const r = await commit(dir);
    expect(r.stderr).toBe("");
    expect(r.code).toBe(0);
  });

  it("refuses a unit while a break of it did not finish", async () => {
    const dir = setup([{ files: ["src/a.ts"], test: true, negative: [1] }]);
    write(dir, "src/a.ts");
    saveRun(dir, 1, "red", "2026-01-01T00:00:00Z");
    saveRun(dir, 1, "green", "2026-01-01T00:01:00Z");
    saveBreak(dir, 1, 1, "2026-01-01T00:02:00Z");
    const marker = join(dir, ".git/cstack/runs/plan/units/1/break-pending");
    mkdirSync(marker, { recursive: true });
    writeFileSync(join(marker, "marker.json"), JSON.stringify({ fingerprints: { "src/a.ts": "0".repeat(64) } }));
    const r = await commit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(
      `cstack unit commit: An earlier break of unit 1 did not finish, and these files of the unit differ from its saved passing run:\n  src/a.ts\nIts patch may still be on disk. Remove it with \`git apply -R --recount ${marker}/break.patch\` from the root of the repository, or copy the files back from ${marker}/files. When the files are right, you may delete the folder ${marker} yourself. Then run this command again.\n`,
    );
    expect(r.stderr).not.toContain("names negative criterion");
  });

  it("refuses a unit while a marker of another unit of the run differs", async () => {
    const dir = setup([{ files: ["src/a.ts"] }]);
    write(dir, "src/a.ts");
    const marker = join(dir, ".git/cstack/runs/plan/units/2/break-pending");
    mkdirSync(marker, { recursive: true });
    writeFileSync(join(marker, "marker.json"), JSON.stringify({ fingerprints: { "src/a.ts": "0".repeat(64) } }));
    const r = await commit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("An earlier break of unit 2 did not finish");
    expect(git(dir, "log", "--oneline").split("\n")).toHaveLength(1 + 1);
  });

  const differ = (n: number, files: string[], advice = `Run \`cstack unit green ${n}\` again.`) =>
    `These files of unit ${n} differ from its saved passing run:\n${files.map((f) => `  ${f}\n`).join("")}The commit must hold the files that \`cstack unit green ${n}\` saw pass. ${advice}`;

  it("refuses a unit whose test file changed after its passing run, names the file, and commits it after a new passing run", async () => {
    const dir = setup([{ files: ["src/a.ts", "src/c.ts"], test: true }]);
    write(dir, "src/a.ts");
    write(dir, "src/c.ts");
    saveRun(dir, 1, "red", "2026-01-01T00:00:00Z");
    saveRun(dir, 1, "green", "2026-01-01T00:01:00Z");
    write(dir, "src/a.ts", "edited after the run");
    const head = git(dir, "rev-parse", "HEAD");
    const r = await commit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(differ(1, ["src/a.ts"]));
    expect(r.stderr).not.toContain("src/c.ts");
    expect(git(dir, "rev-parse", "HEAD")).toBe(head);
    saveRun(dir, 1, "green", "2026-01-01T00:02:00Z");
    const again = await commit(dir);
    expect(again.stderr).toBe("");
    expect(again.code).toBe(0);
  });

  it("refuses a unit whose code file changed after its passing run and names only that file", async () => {
    const dir = setup([{ files: ["src/a.ts"] }, { files: ["src/b.ts", "src/c.ts"], test: true }]);
    write(dir, "src/b.ts");
    write(dir, "src/c.ts");
    saveRun(dir, 2, "red", "2026-01-01T00:00:00Z");
    saveRun(dir, 2, "green", "2026-01-01T00:01:00Z");
    write(dir, "src/c.ts", "edited after the run");
    const r = await commit(dir, "2");
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(differ(2, ["src/c.ts"]));
    expect(r.stderr).not.toContain("src/b.ts");
  });

  it("refuses a passing run without the hashes of the files, saved by an older cstack", async () => {
    const dir = setup([{ files: ["src/a.ts"], test: true }]);
    write(dir, "src/a.ts");
    saveRun(dir, 1, "red", "2026-01-01T00:00:00Z");
    saveRun(dir, 1, "green", "2026-01-01T00:01:00Z", "none");
    const r = await commit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(
      "The saved passing run of unit 1 holds no hash of the files of the unit, because an older cstack saved it. Run `cstack unit green 1` again.",
    );
    expect(r.stderr).not.toContain("differ from its saved passing run");
  });

  it("counts a file of the unit that the passing run does not hash as changed", async () => {
    const dir = setup([{ files: ["src/a.ts", "src/c.ts"], test: true }]);
    write(dir, "src/a.ts");
    write(dir, "src/c.ts");
    saveRun(dir, 1, "red", "2026-01-01T00:00:00Z");
    saveRun(dir, 1, "green", "2026-01-01T00:01:00Z", { "src/a.ts": unitFileHashes(dir, ["src/a.ts"])["src/a.ts"]! });
    const r = await commit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(differ(1, ["src/c.ts"]));
    expect(r.stderr).not.toContain("  src/a.ts");
  });

  it("asks for cstack unit break again when the unit names a negative criterion", async () => {
    const dir = setup([{ files: ["src/a.ts"], test: true, negative: [1] }]);
    write(dir, "src/a.ts");
    saveRun(dir, 1, "red", "2026-01-01T00:00:00Z");
    saveRun(dir, 1, "green", "2026-01-01T00:01:00Z");
    saveBreak(dir, 1, 1, "2026-01-01T00:02:00Z");
    write(dir, "src/a.ts", "edited after the run");
    const r = await commit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(
      differ(1, ["src/a.ts"], "Run `cstack unit green 1` again, and then `cstack unit break 1` again for each negative criterion of the unit."),
    );
  });

  it("leaves the files to the marker refusal while an earlier break did not finish", async () => {
    const dir = setup([{ files: ["src/a.ts"], test: true, negative: [1] }]);
    write(dir, "src/a.ts");
    saveRun(dir, 1, "red", "2026-01-01T00:00:00Z");
    saveRun(dir, 1, "green", "2026-01-01T00:01:00Z");
    saveBreak(dir, 1, 1, "2026-01-01T00:02:00Z");
    write(dir, "src/a.ts", "edited after the run");
    expect((await commit(dir)).stderr).toContain("differ from its saved passing run");
    const marker = join(dir, ".git/cstack/runs/plan/units/1/break-pending");
    mkdirSync(marker, { recursive: true });
    writeFileSync(join(marker, "marker.json"), JSON.stringify({ fingerprints: { "src/a.ts": "0".repeat(64) } }));
    const r = await commit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("did not finish");
    expect(r.stderr).not.toContain("The commit must hold the files that");
  });

  it("checks the files only against a passing run newer than the failing run", async () => {
    const dir = setup([{ files: ["src/a.ts"], test: true }]);
    write(dir, "src/a.ts");
    saveRun(dir, 1, "red", "2026-01-01T10:00:00Z");
    saveRun(dir, 1, "green", "2026-01-01T09:00:00Z");
    write(dir, "src/a.ts", "edited after the run");
    const old = await commit(dir);
    expect(old.stderr).toContain("Unit 1 has no saved passing run that is newer than its saved failing run.");
    expect(old.stderr).not.toContain("differ from its saved passing run");
    saveRun(dir, 1, "green", "2026-01-01T11:00:00Z");
    write(dir, "src/a.ts", "edited again");
    const newer = await commit(dir);
    expect(newer.stderr).toContain(differ(1, ["src/a.ts"]));
  });

  it("commits only the files of the unit, with its message and trailer", async () => {
    const dir = setup(two);
    write(dir, "src/a.ts");
    write(dir, "src/b.ts");
    const r = await commit(dir);
    expect(r.code).toBe(0);
    expect(r.stdout.trim()).toBe(git(dir, "rev-parse", "--short", "HEAD"));
    expect(git(dir, "show", "--name-only", "--format=", "HEAD")).toBe("src/a.ts");
    const message = git(dir, "log", "-1", "--format=%B");
    expect(message).toBe("feat(cli): add 1\n\nCstack-Unit: 1");
    expect(git(dir, "log", "-1", "--format=%(trailers:key=Cstack-Unit,valueonly)").trim()).toBe("1");
    expect(git(dir, "status", "--porcelain")).toBe("?? src/b.ts");
    expect(existsSync(join(dir, ".git/cstack/unit-commit.lock"))).toBe(false);
  });

  it("refuses when a file of another unit is already staged, and keeps it staged", async () => {
    const dir = setup(two);
    write(dir, "src/a.ts");
    write(dir, "src/b.ts");
    git(dir, "add", "src/b.ts");
    const head = git(dir, "rev-parse", "HEAD");
    const r = await commit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("src/b.ts");
    expect(git(dir, "rev-parse", "HEAD")).toBe(head);
    expect(git(dir, "diff", "--cached", "--name-only")).toBe("src/b.ts");
  });

  it("refuses a unit with no changed file", async () => {
    const dir = setup(two);
    write(dir, "src/b.ts");
    const r = await commit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("no changed file");
  });

  it("lists every broken rule at once", async () => {
    const dir = setup(two);
    git(dir, "add", "plan.md");
    write(dir, "src/b.ts");
    git(dir, "add", "src/b.ts");
    const r = await commit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("src/b.ts");
    expect(r.stderr).toContain("no changed file");
  });

  it("commits a new file and a deleted file of the unit", async () => {
    const dir = setup([{ files: ["src/new.ts", "src/old.ts"] }]);
    write(dir, "src/new.ts");
    rmSync(join(dir, "src/old.ts"));
    const r = await commit(dir);
    expect(r.code).toBe(0);
    expect(git(dir, "show", "--name-status", "--format=", "HEAD").split("\n").sort()).toEqual([
      "A\tsrc/new.ts",
      "D\tsrc/old.ts",
    ]);
  });

  it("commits a deletion that git rm already staged", async () => {
    const dir = setup([{ files: ["src/new.ts", "src/old.ts"] }]);
    write(dir, "src/new.ts");
    git(dir, "rm", "-q", "src/old.ts");
    const r = await commit(dir);
    expect(r.stderr).toBe("");
    expect(r.code).toBe(0);
    expect(git(dir, "show", "--name-status", "--format=", "HEAD").split("\n").sort()).toEqual([
      "A\tsrc/new.ts",
      "D\tsrc/old.ts",
    ]);
    expect(git(dir, "status", "--porcelain")).toBe("");
  });

  it("commits a rename that git mv already staged, when the unit lists both paths", async () => {
    const dir = setup([{ files: ["src/old.ts", "src/moved.ts"] }]);
    git(dir, "mv", "src/old.ts", "src/moved.ts");
    const r = await commit(dir);
    expect(r.stderr).toBe("");
    expect(r.code).toBe(0);
    expect(git(dir, "show", "--name-status", "--no-renames", "--format=", "HEAD").split("\n").sort()).toEqual([
      "A\tsrc/moved.ts",
      "D\tsrc/old.ts",
    ]);
    expect(git(dir, "status", "--porcelain")).toBe("");
  });

  it("unstages only what it staged when the hook fails after a git rm", async () => {
    const dir = setup([{ files: ["src/new.ts", "src/old.ts"] }]);
    write(dir, "src/new.ts");
    git(dir, "rm", "-q", "src/old.ts");
    const hook = join(dir, ".git/hooks/pre-commit");
    mkdirSync(dirname(hook), { recursive: true });
    writeFileSync(hook, "#!/bin/sh\nexit 1\n");
    chmodSync(hook, 0o755);
    const r = await commit(dir);
    expect(r.code).toBe(5);
    expect(git(dir, "status", "--porcelain", "--untracked-files=all").split("\n").sort()).toEqual(["?? src/new.ts", "D  src/old.ts"]);
  });

  it("exits with 5 and prints the output of a failing hook, and unstages what it staged", async () => {
    const dir = setup(two);
    write(dir, "src/a.ts");
    const hook = join(dir, ".git/hooks/pre-commit");
    mkdirSync(dirname(hook), { recursive: true });
    writeFileSync(hook, "#!/bin/sh\necho hook says no\nexit 1\n");
    chmodSync(hook, 0o755);
    const r = await commit(dir);
    expect(r.code).toBe(5);
    expect(r.stderr + r.stdout).toContain("hook says no");
    expect(git(dir, "diff", "--cached", "--name-only")).toBe("");
    expect(git(dir, "status", "--porcelain")).toBe("?? src/a.ts");
    expect(existsSync(join(dir, ".git/cstack/unit-commit.lock"))).toBe(false);
  });

  it("keeps a message with shell characters byte for byte", async () => {
    const dir = setup([{ files: ["src/a.ts"], message: "feat(cli): $(touch pwned) `touch pwned2`" }]);
    write(dir, "src/a.ts");
    const r = await commit(dir);
    expect(r.code).toBe(0);
    expect(git(dir, "log", "-1", "--format=%s")).toBe("feat(cli): $(touch pwned) `touch pwned2`");
    expect(existsSync(join(dir, "pwned"))).toBe(false);
    expect(existsSync(join(dir, "pwned2"))).toBe(false);
  });

  const saveSettings = (dir: string, text: string) => {
    mkdirSync(join(dir, ".cstack"));
    writeFileSync(join(dir, ".cstack/settings.json"), text);
  };
  const body = (dir: string) => git(dir, "log", "-1", "--format=%B").trimEnd().split("\n");

  it("adds the attribution lines right after the trailer, and git still reads them as trailers", async () => {
    const dir = setup(two);
    saveSettings(dir, JSON.stringify({ version: 1, commitAttribution: ["Assisted-by: test agent <agent@example.com>"] }));
    write(dir, "src/a.ts");
    const r = await commit(dir);
    expect(r.code).toBe(0);
    expect(body(dir).slice(-2)).toEqual(["Cstack-Unit: 1", "Assisted-by: test agent <agent@example.com>"]);
    expect(git(dir, "log", "-1", "--format=%(trailers:key=Cstack-Unit,valueonly)").trim()).toBe("1");
    expect(git(dir, "log", "-1", "--format=%(trailers:key=Assisted-by,valueonly)").trim()).toBe("test agent <agent@example.com>");
  });

  it("keeps the unit trailer last with no settings file or an empty list", async () => {
    const dir = setup(two);
    write(dir, "src/a.ts");
    expect((await commit(dir)).code).toBe(0);
    expect(body(dir).at(-1)).toBe("Cstack-Unit: 1");
    saveSettings(dir, JSON.stringify({ version: 1, commitAttribution: [] }));
    write(dir, "src/b.ts");
    expect((await commit(dir, "2")).code).toBe(0);
    expect(body(dir).at(-1)).toBe("Cstack-Unit: 2");
  });

  it("exits with 3 and stages nothing when the settings file is invalid", async () => {
    const dir = setup(two);
    saveSettings(dir, JSON.stringify({ reviewer: "x" }));
    write(dir, "src/a.ts");
    const r = await commit(dir);
    expect(r.code).toBe(3);
    expect(r.stderr).toContain("cstack unit commit: ");
    expect(r.stderr).toContain("reviewer");
    expect(git(dir, "diff", "--cached", "--name-only")).toBe("");
  });

  it("exits with 1 and names the holder when the lock is taken", async () => {
    const dir = setup(two);
    write(dir, "src/a.ts");
    mkdirSync(join(dir, ".git/cstack"), { recursive: true });
    writeFileSync(join(dir, ".git/cstack/unit-commit.lock"), JSON.stringify({ unit: 2, pid: process.pid }));
    const r = await commit(dir);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("unit 2");
  });

  it("exits with 2 for a unit the plan does not have", async () => {
    const dir = setup(two);
    for (const n of ["3", "0", "x"]) expect((await commit(dir, n)).code).toBe(2);
  });

  describe("refusals before staging", () => {
    const tested: U[] = [{ files: ["src/a.ts"], test: true }];

    it("refuses a Test unit with a failing run and no passing run", async () => {
      const dir = setup(tested);
      write(dir, "src/a.ts");
      saveRun(dir, 1, "red", "2026-01-01T10:00:00Z");
      const r = await commit(dir);
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("passing run");
      expect(git(dir, "diff", "--cached", "--name-only")).toBe("");
    });

    it("refuses a passing run older than the failing run, and accepts a newer one", async () => {
      const dir = setup(tested);
      write(dir, "src/a.ts");
      saveRun(dir, 1, "red", "2026-01-01T10:00:00Z");
      saveRun(dir, 1, "green", "2026-01-01T09:00:00Z");
      expect((await commit(dir)).code).toBe(1);
      saveRun(dir, 1, "green", "2026-01-01T11:00:00Z");
      expect((await commit(dir)).code).toBe(0);
    });

    it("exits with 3 when a saved run is not valid JSON", async () => {
      const dir = setup(tested);
      write(dir, "src/a.ts");
      saveRun(dir, 1, "red", "{not json");
      expect((await commit(dir)).code).toBe(3);
    });

    it("refuses a unit whose dependency has no commit", async () => {
      const dir = setup([{ files: ["src/a.ts"] }, { files: ["src/b.ts"], dependsOn: [1] }]);
      write(dir, "src/b.ts");
      const r = await commit(dir, "2");
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("unit 1");
    });

    it("refuses while another unit that shares a file has started without a commit", async () => {
      const dir = setup([{ files: ["src/a.ts"] }, { files: ["src/a.ts"], test: true }]);
      write(dir, "src/a.ts");
      saveRun(dir, 2, "red", "2026-01-01T10:00:00Z");
      const r = await commit(dir);
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("unit 2");
      expect(r.stderr).toContain("src/a.ts");
    });

    it("refuses a blocked unit with its reason", async () => {
      const dir = setup([{ files: ["src/a.ts"], blocked: "waiting for the design" }]);
      write(dir, "src/a.ts");
      const r = await commit(dir);
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("waiting for the design");
    });

    it("refuses a path under a symbolic link and a path that git ignores", async () => {
      const dir = setup([{ files: ["lnk/z.ts", "src/skip.ts", "src/a.ts"] }]);
      mkdirSync(join(dir, "real"));
      symlinkSync(join(dir, "real"), join(dir, "lnk"));
      writeFileSync(join(dir, ".gitignore"), "src/skip.ts\n");
      write(dir, "src/skip.ts");
      write(dir, "src/a.ts");
      const r = await commit(dir);
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("lnk/z.ts");
      expect(r.stderr).toContain("src/skip.ts");
      expect(git(dir, "diff", "--cached", "--name-only")).toBe("");
    });

    it("lists two broken rules in one message", async () => {
      const dir = setup([{ files: ["src/a.ts"], test: true, blocked: "later" }]);
      write(dir, "src/a.ts");
      saveRun(dir, 1, "red", "2026-01-01T10:00:00Z");
      const r = await commit(dir);
      expect(r.stderr).toContain("later");
      expect(r.stderr).toContain("passing run");
    });
  });

  describe("--message", () => {
    const subject = (dir: string, rev = "HEAD") => git(dir, "log", "-1", "--format=%s", rev);
    const second = async (dir: string, extra: string[] = []) => {
      write(dir, "src/a.ts", "one");
      expect((await commit(dir)).code).toBe(0);
      write(dir, "src/a.ts", "two");
      return commit(dir, "1", 300, extra);
    };

    it("refuses a second commit of a unit without --message and commits nothing", async () => {
      const dir = setup(two);
      write(dir, "src/a.ts", "one");
      await commit(dir);
      write(dir, "src/a.ts", "two");
      const head = git(dir, "rev-parse", "HEAD");
      const r = await commit(dir);
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("--message");
      expect(r.stderr).toContain("feat(cli): add 1");
      expect(r.stderr).toContain('cstack unit commit 1 --message "');
      expect(git(dir, "rev-parse", "HEAD")).toBe(head);
      expect(git(dir, "diff", "--cached", "--name-only")).toBe("");
    });

    it("gives a second commit the subject of --message, with the trailer last", async () => {
      const dir = setup(two);
      const r = await second(dir, ["--message", "fix: add the missing cases"]);
      expect(r.code).toBe(0);
      expect(git(dir, "log", "-1", "--format=%B")).toBe("fix: add the missing cases\n\nCstack-Unit: 1");
    });

    it("keeps the subject of the plan on a first commit without --message", async () => {
      const dir = setup(two);
      write(dir, "src/a.ts");
      expect((await commit(dir)).code).toBe(0);
      expect(subject(dir)).toBe("feat(cli): add 1");
    });

    it("uses --message on a first commit, trimmed at both ends", async () => {
      const dir = setup(two);
      write(dir, "src/a.ts");
      expect((await commit(dir, "1", 300, ["--message", "  fix: own subject  "])).code).toBe(0);
      expect(git(dir, "log", "-1", "--format=%B")).toBe("fix: own subject\n\nCstack-Unit: 1");
    });

    it("refuses a --message equal to an earlier subject, also in another case or with spaces", async () => {
      for (const same of ["feat(cli): add 1", "  FEAT(cli): Add 1  "]) {
        const dir = setup(two);
        const r = await second(dir, ["--message", same]);
        expect(r.code).toBe(1);
        expect(r.stderr).toContain("feat(cli): add 1");
        expect(r.stderr).toContain("cstack unit commit 1 --message");
        expect(subject(dir)).toBe("feat(cli): add 1");
        expect(git(dir, "diff", "--cached", "--name-only")).toBe("");
      }
    });

    it("rejects an empty value, spaces only and a line break with exit 2 and stages nothing", async () => {
      for (const bad of ["", "   ", "a\nb"]) {
        const dir = setup(two);
        write(dir, "src/a.ts");
        const r = await commit(dir, "1", 300, ["--message", bad]);
        expect(r.code).toBe(2);
        expect(r.stderr).toContain("Usage: cstack unit commit <n> [--message <subject>] [--plan <file>]");
        expect(git(dir, "diff", "--cached", "--name-only")).toBe("");
      }
    });

    it("names each earlier subject of the unit once, with no empty subject", async () => {
      const dir = setup(two);
      expect((await second(dir, ["--message", "fix: two"])).code).toBe(0);
      write(dir, "src/a.ts", "three");
      const r = await commit(dir);
      expect(r.code).toBe(1);
      expect(r.stderr).toContain('with the subject "fix: two", "feat(cli): add 1". Give');
      expect(r.stderr).not.toContain('""');
    });

    it("lists the missing --message together with another broken rule", async () => {
      const dir = setup([{ files: ["src/a.ts"] }, { files: ["src/b.ts"] }]);
      write(dir, "src/a.ts", "one");
      await commit(dir);
      write(dir, "src/a.ts", "two");
      write(dir, "src/b.ts");
      git(dir, "add", "src/b.ts");
      const r = await commit(dir);
      expect(r.code).toBe(1);
      expect(r.stderr).toContain("--message");
      expect(r.stderr).toContain("src/b.ts is staged");
    });

    it("is accepted in a mention of the command list", () => {
      expect(matchMention('unit commit 1 --message "x" --plan plan.md').ok).toBe(true);
    });
  });
});
