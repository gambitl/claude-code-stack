import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { Io } from "../src/io.js";
import { spawn, spawnSync } from "node:child_process";
import { unitFileHashes } from "../src/unit-test-runs.js";
import { git } from "./helpers/plan-repo.js";

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const approved = readFileSync(new URL("./fixtures/plans/approved.md", import.meta.url), "utf8");

const FILES = ["src/a.ts", "src/b.ts", "test/a.test.ts"];
const SETTINGS = '{"version":1,"testCommands":{"all":"true","file":"sh {file} {report}","report":"junit"}}';

// The fake test reads src/a.ts. The line `rule=off` makes "rule case" fail, and `other=off` makes "other case" fail.
// A line `loop=on` makes the test loop forever, `start=off` makes it exit with 127, `report=off` makes it write no report,
// `rule=error` and `rule=skip` change the result of "rule case", and `other=tamper` changes src/b.ts, a second file of the unit.
const FAKE_TEST = `out="$1"
grep -q 'loop=on' src/a.ts && while :; do :; done
grep -q 'start=off' src/a.ts && exit 127
grep -q 'report=off' src/a.ts && exit 1
grep -q 'other=tamper' src/a.ts && echo tampered >> src/b.ts
grep -q 'peek=on' src/a.ts && { cp .git/cstack/unit-commit.lock .git/lock-seen; cp -R .git/cstack/runs/plan/units/1/break-pending .git/marker-seen; }
grep -q 'sleep=on' src/a.ts && { echo up > .git/sleeping; sleep 4; }
grep -q 'rewrite=on' src/a.ts && echo junk > "$(cat .git/patchpath)"
r=passed; grep -q 'rule=off' src/a.ts && r=failed
grep -q 'rule=error' src/a.ts && r=error
grep -q 'rule=skip' src/a.ts && r=skipped
o=passed; grep -q 'other=off' src/a.ts && o=failed
emit() { case "$2" in failed) echo "<testcase name=\\"$1\\"><failure message=\\"x\\"/></testcase>";; error) echo "<testcase name=\\"$1\\"><error message=\\"x\\"/></testcase>";; skipped) echo "<testcase name=\\"$1\\"><skipped/></testcase>";; *) echo "<testcase name=\\"$1\\"/>";; esac; }
{ echo '<testsuites><testsuite name="s">'; emit "rule case" $r; emit "other case" $o; echo '</testsuite></testsuites>'; } > "$out"
[ "$r$o" = passedpassed ] || exit 1
`;

function planText(cases: string[], criterionCase: string): string {
  const head = approved
    .slice(0, approved.indexOf("## Implementation units"))
    .replace("## Negative criteria\n\nnone", "## Negative criteria\n\n1. The rule must hold.");
  const tail = approved.slice(approved.indexOf("## Documentation duties"));
  const tests = cases.map((c) => `- Test: \`test/a.test.ts\`: ${c}`).join("\n");
  const unit = `### Unit 1: Thing 1\n- Files: ${FILES.map((f) => `\`${f}\``).join(", ")}\n${tests}\n- Negative criterion 1: ${criterionCase}\n- Minimum code: Write it.\n- Refactor: None.\n- Commit message: \`feat(cli): add 1\`\n- Depends on: none\n`;
  return `${head}## Implementation units\n\n${unit}\n${tail}`;
}

function setup(cases = ["rule case", "other case"], criterionCase = "rule case") {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "cstack-break-")));
  made.push(dir);
  git(dir, "init", "-b", "main");
  writeFileSync(join(dir, "start.txt"), "x");
  git(dir, "add", ".");
  git(dir, "commit", "-m", "chore: start");
  git(dir, "switch", "-c", "feature");
  writeFileSync(join(dir, "plan.md"), planText(cases, criterionCase));
  git(dir, "add", "plan.md");
  git(dir, "commit", "-m", "docs: plan");
  mkdirSync(join(dir, ".cstack"));
  writeFileSync(join(dir, ".cstack/settings.json"), SETTINGS);
  mkdirSync(join(dir, "src"));
  mkdirSync(join(dir, "test"));
  writeFileSync(join(dir, "src/a.ts"), "rule=on\nother=on\n");
  writeFileSync(join(dir, "src/b.ts"), "b\n");
  writeFileSync(join(dir, "test/a.test.ts"), FAKE_TEST);
  const folder = join(dir, ".git/cstack/runs/plan/units/1");
  mkdirSync(folder, { recursive: true });
  const base = { command: "x", exitCode: 0, commit: "x", testFile: "test/a.test.ts", testFileSha256: "0" };
  writeFileSync(join(folder, "red.json"), JSON.stringify({ ...base, time: "2026-01-01T00:00:00.000Z" }));
  writeFileSync(
    join(folder, "green.json"),
    JSON.stringify({ ...base, time: "2026-01-01T00:00:10.000Z", unitFiles: unitFileHashes(dir, FILES) }),
  );
  return dir;
}

const patchOf = (line: string) =>
  `--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1,2 +1,2 @@\n-${line.split(">")[0]}\n+${line.split(">")[1]}\n ${line.split(">")[2]}\n`;

function writePatch(dir: string, name: string, text: string | Buffer): string {
  const path = join(dir, "..", `${name}-${createHash("sha256").update(dir).digest("hex").slice(0, 8)}.patch`);
  writeFileSync(path, text);
  made.push(path);
  return path;
}

async function breakRule(dir: string, patch: string, ...extra: string[]) {
  const { unitBreak } = await import("../src/commands/unit-break.js");
  const out = { stdout: "", stderr: "" };
  const io: Io = { stdout: (t) => (out.stdout += t), stderr: (t) => (out.stderr += t) };
  const code = await unitBreak(["1", "--criterion", "1", "--patch", patch, ...extra, "--plan", "plan.md"], io, dir);
  return { code, ...out };
}

const saved = (dir: string, name: string) => join(dir, ".git/cstack/runs/plan/units/1", name);
const BREAK_RULE = "rule=on>rule=off>other=on";
const BREAK_OTHER = "rule=on>rule=on>other=on";

describe("cstack unit break", () => {
  it("accepts a patch under which the named case fails, puts the files back and saves the result", async () => {
    const dir = setup();
    const patch = writePatch(dir, "rule", patchOf(BREAK_RULE));
    const r = await breakRule(dir, patch);
    expect(r.stderr).toBe("");
    expect(r.code).toBe(0);
    expect(r.stdout).toContain('cstack unit break: Under the patch, "rule case" fails, so it proves negative criterion 1 of unit 1.\n');
    expect(r.stdout).toContain("The files of unit 1 are back as its saved passing run had them.");
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("rule=on\nother=on\n");
    const result = JSON.parse(readFileSync(saved(dir, "break-1.json"), "utf8"));
    expect(result).toMatchObject({
      criterion: 1,
      case: '"rule case"',
      exitCode: 1,
      testFile: "test/a.test.ts",
      patchFiles: ["src/a.ts"],
      cases: [{ name: "rule case", outcome: "failed" }, { name: "other case", outcome: "passed" }],
    });
    expect(result.patchSha256).toBe(createHash("sha256").update(readFileSync(patch)).digest("hex"));
    expect(readFileSync(saved(dir, "break-1.patch"), "utf8")).toBe(readFileSync(patch, "utf8"));
    expect(existsSync(saved(dir, "break-1.log"))).toBe(true);
  });

  it("refuses a patch that breaks no test, and puts the files back", async () => {
    const dir = setup();
    const r = await breakRule(dir, writePatch(dir, "none", patchOf("rule=on>rule=on #x>other=on")));
    expect(r.code).toBe(1);
    expect(r.stderr).toBe(
      'cstack unit break: The patch breaks no test: no case of test/a.test.ts failed under it. So "rule case" does not prove negative criterion 1.\nThe files of unit 1 are back as its saved passing run had them. Nothing is saved.\n',
    );
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("rule=on\nother=on\n");
    expect(existsSync(saved(dir, "break-1.json"))).toBe(false);
  });

  it("refuses a patch under which other cases fail but not the named case, and names them", async () => {
    const dir = setup();
    const r = await breakRule(dir, writePatch(dir, "other", `--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1,2 +1,2 @@\n rule=on\n-other=on\n+other=off\n`));
    expect(r.code).toBe(1);
    expect(r.stderr).toBe(
      'cstack unit break: The patch makes these cases fail, but not "rule case":\n  other case\nSo "rule case" does not prove negative criterion 1. It may test another rule.\nThe files of unit 1 are back as its saved passing run had them. Nothing is saved.\n',
    );
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("rule=on\nother=on\n");
    expect(existsSync(saved(dir, "break-1.json"))).toBe(false);
  });

  it("prints and saves the other cases that failed with the named case", async () => {
    const dir = setup();
    const r = await breakRule(dir, writePatch(dir, "both", `--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1,2 +1,2 @@\n-rule=on\n-other=on\n+rule=off\n+other=off\n`));
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("These other cases failed under the patch too:\n  other case\n");
    const result = JSON.parse(readFileSync(saved(dir, "break-1.json"), "utf8"));
    expect(result.cases).toEqual([{ name: "rule case", outcome: "failed" }, { name: "other case", outcome: "failed" }]);
  });

  it("keeps an earlier accepted break when a later patch is refused", async () => {
    const dir = setup();
    expect((await breakRule(dir, writePatch(dir, "rule", patchOf(BREAK_RULE)))).code).toBe(0);
    const before = readFileSync(saved(dir, "break-1.json"), "utf8");
    const r = await breakRule(dir, writePatch(dir, "none", patchOf(BREAK_OTHER)));
    expect(r.code).toBe(1);
    expect(readFileSync(saved(dir, "break-1.json"), "utf8")).toBe(before);
  });

  it("refuses a patch that does not apply, and runs no test", async () => {
    const dir = setup();
    const r = await breakRule(dir, writePatch(dir, "bad", "--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1,1 +1,1 @@\n-nothing like it\n+x\n"));
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/^cstack unit break: The patch \S+bad-\w+\.patch does not apply to the files of unit 1\. git says: .+\nNothing was applied\.\n$/s);
    expect(existsSync(saved(dir, "break-1.json"))).toBe(false);
  });

  // WHY: git warns about the trailing spaces on its standard error, and that warning is not a change of a file or a mode.
  it("accepts a patch that adds a line ending with spaces", async () => {
    const dir = setup();
    const r = await breakRule(dir, writePatch(dir, "spaces", patchOf("rule=on>rule=off  >other=on")));
    expect(r.stderr).toBe("");
    expect(r.code).toBe(0);
    unchanged(dir);
  });

});

const REWRITE = "--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1,2 +1,2 @@\n-rule=on\n+rule=off rewrite=on\n other=on\n";

describe("cstack unit break, the bytes of the patch", () => {
  it("applies and removes the bytes it checked, even when the patch file changes during the test", async () => {
    const dir = setup();
    const patch = writePatch(dir, "rewrite", REWRITE);
    writeFileSync(join(dir, ".git/patchpath"), patch);
    const r = await breakRule(dir, patch);
    expect(r.stderr).toBe("");
    expect(r.code).toBe(0);
    expect(readFileSync(patch, "utf8")).toBe("junk\n");
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("rule=on\nother=on\n");
    expect(readFileSync(saved(dir, "break-1.patch"), "utf8")).toBe(REWRITE);
  });

  it("keeps the bytes of a patch that is not UTF-8, in the marker and in the saved copy", async () => {
    const dir = setup();
    const bytes = Buffer.from("--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1,2 +1,2 @@\n-rule=on\n+rule=off peek=on \xe9\n other=on\n", "latin1");
    const patch = writePatch(dir, "latin", bytes);
    const r = await breakRule(dir, patch);
    expect(r.stderr).toBe("");
    expect(r.code).toBe(0);
    expect(readFileSync(saved(dir, "break-1.patch")).equals(bytes)).toBe(true);
    expect(readFileSync(join(dir, ".git/marker-seen/break.patch")).equals(bytes)).toBe(true);
    const result = JSON.parse(readFileSync(saved(dir, "break-1.json"), "utf8"));
    expect(result.patchSha256).toBe(createHash("sha256").update(bytes).digest("hex"));
  });

  it("refuses a patch for a file of the unit that is not on disk, as a patch that does not apply", async () => {
    const dir = setup();
    rmSync(join(dir, "src/b.ts"));
    const green = join(dir, ".git/cstack/runs/plan/units/1/green.json");
    writeFileSync(green, JSON.stringify({ ...JSON.parse(readFileSync(green, "utf8")), unitFiles: unitFileHashes(dir, FILES) }));
    const patch = writePatch(dir, "absent", "--- a/src/b.ts\n+++ b/src/b.ts\n@@ -1 +1 @@\n-b\n+c\n");
    const r = await breakRule(dir, patch);
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(new RegExp(`^cstack unit break: The patch ${patch.replace(/[.\\]/g, "\\$&")} does not apply to the files of unit 1\\. git says: .+\nNothing was applied\\.\n$`, "s"));
    expect(existsSync(saved(dir, "break-pending"))).toBe(false);
    noResult(dir);
  });
});

const BACK = "The files of unit 1 are back as its saved passing run had them. Nothing is saved.\n";
const noResult = (dir: string) => expect(existsSync(saved(dir, "break-1.json"))).toBe(false);
const unchanged = (dir: string) => expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("rule=on\nother=on\n");

describe("cstack unit break, results under the patch", () => {
  it("stops a test that loops forever, puts the files back and exits with 5", async () => {
    const dir = setup();
    const r = await breakRule(dir, writePatch(dir, "loop", patchOf("rule=on>loop=on>other=on")), "--timeout", "0.02");
    expect(r.code).toBe(5);
    expect(r.stderr).toBe(`cstack unit break: The test did not end within 0.02 minutes, so cstack stopped it.\n${BACK}`);
    unchanged(dir);
    noResult(dir);
  }, 20_000);

  it("exits with 5 when the test command cannot start, and puts the files back", async () => {
    const dir = setup();
    const r = await breakRule(dir, writePatch(dir, "start", patchOf("rule=on>start=off>other=on")));
    expect(r.code).toBe(5);
    expect(r.stderr).toBe(`cstack unit break: The test command could not start (exit code 127).\n${BACK}`);
    unchanged(dir);
    noResult(dir);
  });

  it("refuses a named case that ended with an error", async () => {
    const dir = setup();
    const r = await breakRule(dir, writePatch(dir, "error", patchOf("rule=on>rule=error>other=on")));
    expect(r.code).toBe(1);
    expect(r.stderr).toBe(
      `cstack unit break: "rule case" ended with an error under the patch, so its setup broke before its own check ran. Only a failed check proves negative criterion 1.\n${BACK}`,
    );
    unchanged(dir);
    noResult(dir);
  });

  it("refuses a named case that was skipped", async () => {
    const dir = setup();
    const r = await breakRule(dir, writePatch(dir, "skip", patchOf("rule=on>rule=skip>other=on")));
    expect(r.code).toBe(1);
    expect(r.stderr).toBe(
      `cstack unit break: "rule case" was skipped under the patch, so it never ran. A failing beforeAll hook is a common cause.\n${BACK}`,
    );
    unchanged(dir);
    noResult(dir);
  });

  it("refuses a named case that is not in the report", async () => {
    const dir = setup(["rule case", "ghost case"], "ghost case");
    const r = await breakRule(dir, writePatch(dir, "rule", patchOf(BREAK_RULE)));
    expect(r.code).toBe(1);
    expect(r.stderr).toBe(
      `cstack unit break: "ghost case" is not in the test report under the patch. Write the case name exactly as the test report names it.\n${BACK}`,
    );
    unchanged(dir);
    noResult(dir);
  });

  it("refuses a run that wrote no report", async () => {
    const dir = setup();
    const r = await breakRule(dir, writePatch(dir, "noreport", patchOf("rule=on>report=off>other=on")));
    expect(r.code).toBe(1);
    expect(r.stderr).toBe(
      `cstack unit break: The test command wrote no report that cstack can read under the patch, so cstack cannot see whether "rule case" failed. The reader of the report says: The test command wrote no report file.\n${BACK}`,
    );
    unchanged(dir);
    noResult(dir);
  });

  it("names cstack marker fix and the marker folder when the files are not back, and never git apply -R or the files of the marker", async () => {
    const dir = setup();
    const r = await breakRule(dir, writePatch(dir, "tamper", patchOf("rule=on>other=tamper>other=on")));
    const marker = join(dir, ".git/cstack/runs/plan/units/1/break-pending");
    expect(r.code).toBe(6);
    expect(r.stderr).toBe(
      "cstack unit break: These files of unit 1 do not match its saved passing run after cstack removed the patch:\n  src/b.ts\n" +
        `Put them back before anything else. Run \`cstack marker fix\`, which puts the files back and removes the marker ${marker}. Until then, \`cstack unit commit 1\` and \`cstack unit break 1\` refuse the unit. Nothing is saved.\n`,
    );
    expect(r.stderr).not.toContain("git apply -R");
    expect(r.stderr).not.toContain(`${marker}/files`);
    noResult(dir);
  });
});

const USAGE = "Usage: cstack unit break <n> --criterion <k> --patch <file> [--timeout <minutes>] [--plan <file>]\n";

async function runBreak(dir: string, args: string[]) {
  const { unitBreak } = await import("../src/commands/unit-break.js");
  const out = { stdout: "", stderr: "" };
  const io: Io = { stdout: (t) => (out.stdout += t), stderr: (t) => (out.stderr += t) };
  const code = await unitBreak(args, io, dir);
  return { code, ...out };
}

const GOOD = (patch: string) => ["1", "--criterion", "1", "--patch", patch, "--plan", "plan.md"];

function nothingChanged(dir: string) {
  unchanged(dir);
  expect(readFileSync(join(dir, "src/b.ts"), "utf8")).toBe("b\n");
  expect(existsSync(saved(dir, "break-pending"))).toBe(false);
  noResult(dir);
}

describe("cstack unit break, checks before the patch", () => {
  const usageCases: Array<[string, (patch: string) => string[], string]> = [
    ["refuses a command line without exactly one unit number", (p) => ["--criterion", "1", "--patch", p, "--plan", "plan.md"], "give exactly one unit number"],
    ["refuses a command line without --criterion", (p) => ["1", "--patch", p, "--plan", "plan.md"], "give --criterion <k>, the number of a negative criterion of the plan"],
    ["refuses a --criterion that is not a whole number from 1", (p) => ["1", "--criterion", "0", "--patch", p, "--plan", "plan.md"], '--criterion takes a whole number from 1, not "0".'],
    ["refuses a command line without --patch", () => ["1", "--criterion", "1", "--plan", "plan.md"], "give --patch <file>, the patch that breaks the rule"],
    ["refuses a --timeout that is not a number of minutes", (p) => [...GOOD(p), "--timeout", "0"], '--timeout takes a number of minutes above 0 and at most 1440, not "0".'],
  ];
  for (const [title, build, problem] of usageCases) {
    it(title, async () => {
      const dir = setup();
      const r = await runBreak(dir, build(writePatch(dir, "rule", patchOf(BREAK_RULE))));
      expect(r.code).toBe(2);
      expect(r.stderr).toBe(`cstack unit break: ${problem}\n${USAGE}`);
      expect(r.stdout).toBe("");
      nothingChanged(dir);
    });
  }

  it("refuses a unit that is not in the plan", async () => {
    const dir = setup();
    const r = await runBreak(dir, ["7", ...GOOD("x").slice(1)]);
    expect(r.code).toBe(2);
    expect(r.stderr).toBe('cstack unit break: "7" is not a unit of the plan. The plan has units 1.\n');
    nothingChanged(dir);
  });

  it("refuses a unit that does not name the criterion", async () => {
    const dir = setup();
    const r = await runBreak(dir, ["1", "--criterion", "2", "--patch", writePatch(dir, "rule", patchOf(BREAK_RULE)), "--plan", "plan.md"]);
    expect(r.code).toBe(1);
    expect(r.stderr).toBe(
      "cstack unit break: Unit 1 does not name the negative criterion 2. Name it on a `- Negative criterion 2:` line of the unit, with the case that proves it.\n",
    );
    nothingChanged(dir);
  });

  it("refuses settings without testCommands", async () => {
    const dir = setup();
    writeFileSync(join(dir, ".cstack/settings.json"), '{"version":1}');
    const r = await runBreak(dir, GOOD(writePatch(dir, "rule", patchOf(BREAK_RULE))));
    expect(r.code).toBe(3);
    expect(r.stderr).toBe("cstack unit break: The settings have no `testCommands.all`. Add it to `.cstack/settings.json`.\n");
    nothingChanged(dir);
  });

  it("refuses settings that declare no per-case report", async () => {
    const dir = setup();
    writeFileSync(join(dir, ".cstack/settings.json"), '{"version":1,"testCommands":{"all":"true"}}');
    const r = await runBreak(dir, GOOD(writePatch(dir, "rule", patchOf(BREAK_RULE))));
    expect(r.code).toBe(3);
    expect(r.stderr).toBe(
      'cstack unit break: The settings declare no per-case report, so cstack cannot see which case fails under the patch. Add {report} to testCommands.file and "report": "junit" to testCommands in .cstack/settings.json.\n',
    );
    nothingChanged(dir);
  });

  it("refuses a unit with no saved passing run", async () => {
    const dir = setup();
    rmSync(saved(dir, "green.json"));
    const r = await runBreak(dir, GOOD(writePatch(dir, "rule", patchOf(BREAK_RULE))));
    expect(r.code).toBe(1);
    expect(r.stderr).toBe("cstack unit break: Unit 1 has no saved passing run. Run `cstack unit green 1` first.\n");
    nothingChanged(dir);
  });

  it("refuses a passing run that is not newer than the failing run", async () => {
    const dir = setup();
    const green = JSON.parse(readFileSync(saved(dir, "green.json"), "utf8"));
    writeFileSync(saved(dir, "green.json"), JSON.stringify({ ...green, time: "2026-01-01T00:00:00.000Z" }));
    const r = await runBreak(dir, GOOD(writePatch(dir, "rule", patchOf(BREAK_RULE))));
    expect(r.code).toBe(1);
    expect(r.stderr).toBe(
      "cstack unit break: Unit 1 has no saved passing run that is newer than its saved failing run. Run `cstack unit green 1` again.\n",
    );
    nothingChanged(dir);
  });

  it("refuses a passing run without the hash of the files of the unit", async () => {
    const dir = setup();
    const green = JSON.parse(readFileSync(saved(dir, "green.json"), "utf8"));
    delete green.unitFiles;
    writeFileSync(saved(dir, "green.json"), JSON.stringify(green));
    const r = await runBreak(dir, GOOD(writePatch(dir, "rule", patchOf(BREAK_RULE))));
    expect(r.code).toBe(1);
    expect(r.stderr).toBe(
      "cstack unit break: The saved passing run of unit 1 holds no hash of the files of the unit, because an older cstack saved it. Run `cstack unit green 1` again.\n",
    );
    nothingChanged(dir);
  });

  it("refuses a unit whose files differ from its saved passing run, and applies nothing", async () => {
    const dir = setup();
    writeFileSync(join(dir, "src/b.ts"), "changed\n");
    const r = await runBreak(dir, GOOD(writePatch(dir, "rule", patchOf(BREAK_RULE))));
    expect(r.code).toBe(1);
    expect(r.stderr).toBe(
      "cstack unit break: These files of unit 1 differ from its saved passing run:\n  src/b.ts\nThe patch must start from the code that `cstack unit green 1` tested. Run `cstack unit green 1` again, or put the files back. Nothing was applied.\n",
    );
    expect(readFileSync(join(dir, "src/b.ts"), "utf8")).toBe("changed\n");
    unchanged(dir);
    noResult(dir);
  });
});

describe("cstack unit break, checks of the patch", () => {
  const prefix = "cstack unit break: ";
  const refused = (r: { code: number; stdout: string; stderr: string }, dir: string, message: string) => {
    expect(r.code).toBe(1);
    expect(r.stderr).toBe(`${prefix}${message}`);
    expect(r.stdout).toBe("");
    unchanged(dir);
    noResult(dir);
  };

  it("refuses a patch file that cannot be read", async () => {
    const dir = setup();
    refused(await breakRule(dir, "missing.patch"), dir, "The patch file missing.patch cannot be read.\n");
  });

  it("refuses a patch that git cannot read", async () => {
    const dir = setup();
    const patch = writePatch(dir, "garbage", "hello\n");
    const r = await breakRule(dir, patch);
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(new RegExp(`^${prefix}git cannot read the patch ${patch.replace(/[.\\]/g, "\\$&")}: error: .+\\n$`, "s"));
    unchanged(dir);
    noResult(dir);
  });

  it("refuses a patch that changes no file", async () => {
    const dir = setup();
    const patch = writePatch(dir, "valid", patchOf(BREAK_RULE));
    // A git that reads the patch but lists no path, because real git never does that.
    const realGit = spawnSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim();
    const shim = join(dir, "..", `shim-${createHash("sha256").update(dir).digest("hex").slice(0, 8)}`);
    mkdirSync(shim);
    made.push(shim);
    writeFileSync(join(shim, "git"), `#!/bin/sh\n[ "$1 $2" = "apply --numstat" ] && exit 0\nexec ${realGit} "$@"\n`, { mode: 0o755 });
    const before = process.env.PATH;
    process.env.PATH = `${shim}:${before}`;
    try {
      refused(await breakRule(dir, patch), dir, `The patch ${patch} changes no file.\n`);
    } finally {
      process.env.PATH = before;
    }
  });

  it("refuses a patch that creates, deletes, renames or copies a file, or changes a mode", async () => {
    const head = "A break may only change lines of existing files of unit 1. git describes it so:\n";
    const cases: Array<[string, string, string]> = [
      ["create", "diff --git a/src/a.ts b/src/a.ts\nnew file mode 100644\n--- /dev/null\n+++ b/src/a.ts\n@@ -0,0 +1 @@\n+x\n", "create mode 100644 src/a.ts"],
      ["delete", "diff --git a/src/a.ts b/src/a.ts\ndeleted file mode 100644\n--- a/src/a.ts\n+++ /dev/null\n@@ -1,2 +0,0 @@\n-rule=on\n-other=on\n", "delete mode 100644 src/a.ts"],
      ["rename", "diff --git a/src/a.ts b/src/b.ts\nsimilarity index 100%\nrename from src/a.ts\nrename to src/b.ts\n", "rename src/{a.ts => b.ts} (100%)"],
      ["copy", "diff --git a/src/a.ts b/src/b.ts\nsimilarity index 100%\ncopy from src/a.ts\ncopy to src/b.ts\n", "copy src/{a.ts => b.ts} (100%)"],
      ["mode", "diff --git a/src/a.ts b/src/a.ts\nold mode 100644\nnew mode 100755\n", "mode change 100644 => 100755 src/a.ts"],
    ];
    for (const [name, text, line] of cases) {
      const dir = setup();
      const patch = writePatch(dir, name, text);
      refused(
        await breakRule(dir, patch),
        dir,
        `The patch ${patch} creates, deletes, renames or copies a file, or changes a mode. ${head}  ${line}\nNothing was applied.\n`,
      );
    }
  });

  it("refuses a patch that changes a test file, before it is applied", async () => {
    const dir = setup();
    const patch = writePatch(dir, "test", "--- a/test/a.test.ts\n+++ b/test/a.test.ts\n@@ -1 +1 @@\n-out=\"$1\"\n+out=\"$1\" #x\n");
    refused(
      await breakRule(dir, patch),
      dir,
      `The patch ${patch} changes files that a break may not change:\n  test/a.test.ts is a test file.\nA break changes only the code of unit 1, never a test. Nothing was applied.\n`,
    );
    expect(readFileSync(join(dir, "test/a.test.ts"), "utf8")).toBe(FAKE_TEST);
  });

  it("refuses a patch that changes a file outside the unit, before it is applied", async () => {
    const dir = setup();
    const body = (f: string) => `diff --git a/${f} b/${f}\n--- a/${f}\n+++ b/${f}\n@@ -1 +1 @@\n-x\n+y\n`;
    const patch = writePatch(dir, "outside", `${body("src/c.ts")}${body("src/c.test.ts")}${body("src/a.ts")}`);
    refused(
      await breakRule(dir, patch),
      dir,
      `The patch ${patch} changes files that a break may not change:\n  src/c.ts is not a file of unit 1.\n  src/c.test.ts is not a file of unit 1.\nA break changes only the code of unit 1, never a test. Nothing was applied.\n`,
    );
  });

  it("refuses a patch that does not apply to the files of the unit", async () => {
    const dir = setup();
    const patch = writePatch(dir, "stale", "--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1 +1 @@\n-nothing like it\n+x\n");
    const r = await breakRule(dir, patch);
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(new RegExp(`^${prefix}The patch ${patch.replace(/[.\\]/g, "\\$&")} does not apply to the files of unit 1\\. git says: .+\nNothing was applied\\.\n$`, "s"));
    unchanged(dir);
    noResult(dir);
  });
});

const PEEK = "--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1,2 +1,2 @@\n-rule=on\n+rule=off peek=on\n other=on\n";
const SLEEP = "--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1,2 +1,2 @@\n-rule=on\n+rule=off sleep=on\n other=on\n";
const ORIGINAL = "rule=on\nother=on\n";
const markerOf = (dir: string) => saved(dir, "break-pending");
const lockOf = (dir: string) => join(dir, ".git/cstack/unit-commit.lock");

// WHY: the sources import "./x.js" and use parameter properties, which node cannot strip. This hook maps .js to .ts
// and compiles the .ts files with the transform that vite, which runs these tests, already ships.
function startChild(dir: string, patch: string) {
  const source = new URL("../src/commands/unit-break.ts", import.meta.url).href;
  const hookPath = join(dir, "hook.mjs");
  writeFileSync(hookPath, `
    import { transformWithOxc } from ${JSON.stringify(import.meta.resolve("vite"))};
    import { readFileSync } from "node:fs";
    export async function resolve(s, c, next) {
      try { return await next(s, c); } catch (e) { if (s.endsWith(".js")) return next(s.slice(0, -3) + ".ts", c); throw e; }
    }
    export async function load(url, c, next) {
      if (!url.endsWith(".ts")) return next(url, c);
      const out = await transformWithOxc(readFileSync(new URL(url), "utf8"), new URL(url).pathname);
      return { format: "module", shortCircuit: true, source: out.code };
    }
  `);
  const script = `
    import { register } from "node:module";
    register(${JSON.stringify(pathToFileURL(hookPath).href)});
    const { unitBreak } = await import(${JSON.stringify(source)});
    const io = { stdout() {}, stderr: (t) => process.stderr.write(t) };
    process.exitCode = await unitBreak(["1", "--criterion", "1", "--patch", process.argv[1], "--plan", "plan.md"], io, process.argv[2]);
  `;
  const child = spawn(process.execPath, ["--input-type=module", "-e", script, patch, dir], { stdio: ["ignore", "ignore", "pipe"] });
  let stderr = "";
  child.stderr.on("data", (d) => (stderr += d));
  const ended = new Promise<{ code: number | null; signal: string | null; stderr: string }>((resolve) => {
    child.on("exit", (code, signal) => resolve({ code, signal, stderr }));
  });
  return { child, ended };
}

async function waitFor(path: string) {
  for (let i = 0; i < 400 && !existsSync(path); i++) await new Promise((r) => setTimeout(r, 50));
  expect(existsSync(path)).toBe(true);
}

describe("cstack unit break, a break that does not finish", () => {
  it("writes the marker before the patch and removes it after an accepted break", async () => {
    const dir = setup();
    const patch = writePatch(dir, "peek", PEEK);
    const r = await breakRule(dir, patch);
    expect(r.code).toBe(0);
    const seen = join(dir, ".git/marker-seen");
    expect(readFileSync(join(seen, "files/src/a.ts"), "utf8")).toBe(ORIGINAL);
    expect(readFileSync(join(seen, "break.patch"), "utf8")).toBe(PEEK);
    const info = JSON.parse(readFileSync(join(seen, "marker.json"), "utf8"));
    expect(info).toMatchObject({ criterion: 1, patch, files: ["src/a.ts"] });
    expect(typeof info.time).toBe("string");
    expect(existsSync(markerOf(dir))).toBe(false);
  });

  it("keeps the marker when cstack is killed, and refuses the next break until the files are back", async () => {
    const dir = setup();
    const patch = writePatch(dir, "sleep", SLEEP);
    const { child, ended } = startChild(dir, patch);
    await waitFor(join(dir, ".git/sleeping"));
    child.kill("SIGKILL");
    expect((await ended).signal).toBe("SIGKILL");
    expect(existsSync(markerOf(dir))).toBe(true);
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toContain("sleep=on");

    const r = await breakRule(dir, patch);
    expect(r.code).toBe(1);
    expect(r.stderr).toBe(
      "cstack unit break: An earlier break of unit 1 did not finish, and these files of the unit differ from its saved passing run:\n  src/a.ts\n" +
        `Its patch may still be on disk. Run \`cstack marker fix\`, which puts the files back and removes the marker ${markerOf(dir)}. Then run this command again. Nothing was applied.\n`,
    );
    expect(existsSync(markerOf(dir))).toBe(true);
    expect(existsSync(saved(dir, "break-1.json"))).toBe(false);
  }, 30_000);

  it("removes the marker of an earlier break when the files match again, and goes on", async () => {
    const dir = setup();
    mkdirSync(markerOf(dir), { recursive: true });
    writeFileSync(join(markerOf(dir), "marker.json"), "{}");
    const r = await breakRule(dir, writePatch(dir, "rule", patchOf(BREAK_RULE)));
    expect(r.code).toBe(0);
    expect(r.stdout).toContain(
      "cstack unit break: An earlier break of unit 1 did not finish, but the files of the unit match its saved passing run, so cstack removed its marker.\n",
    );
    expect(existsSync(markerOf(dir))).toBe(false);
    expect(existsSync(saved(dir, "break-1.json"))).toBe(true);
  });

  it("puts the files back and removes the marker when cstack gets SIGTERM during the test", async () => {
    const dir = setup();
    const { child, ended } = startChild(dir, writePatch(dir, "sleep", SLEEP));
    await waitFor(join(dir, ".git/sleeping"));
    expect(existsSync(markerOf(dir))).toBe(true);
    child.kill("SIGTERM");
    const end = await ended;
    expect(end.signal).toBe("SIGTERM");
    expect(end.stderr).toContain("cstack unit break: cstack was stopped, and the files of unit 1 are back as its saved passing run had them.\n");
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe(ORIGINAL);
    expect(existsSync(markerOf(dir))).toBe(false);
  }, 30_000);

  it("keeps the marker and says which files differ when cstack gets SIGTERM and the files do not match", async () => {
    const dir = setup();
    const both = SLEEP.replace("-rule=on\n+rule=off sleep=on\n other=on\n", "-rule=on\n-other=on\n+rule=off sleep=on\n+other=tamper\n");
    const { child, ended } = startChild(dir, writePatch(dir, "both", both));
    await waitFor(join(dir, ".git/sleeping"));
    child.kill("SIGTERM");
    const end = await ended;
    expect(end.signal).toBe("SIGTERM");
    expect(end.stderr).toContain("These files of unit 1 do not match its saved passing run after cstack removed the patch:\n  src/b.ts\n");
    expect(end.stderr).not.toContain("cstack was stopped");
    expect(existsSync(join(markerOf(dir), "marker.json"))).toBe(true);
  }, 30_000);

  it("refuses a break while another process holds the commit lock", async () => {
    const dir = setup();
    mkdirSync(join(dir, ".git/cstack"), { recursive: true });
    writeFileSync(lockOf(dir), JSON.stringify({ unit: 2, pid: process.pid, time: new Date().toISOString() }));
    const { unitBreak } = await import("../src/commands/unit-break.js");
    const out = { stdout: "", stderr: "" };
    const io: Io = { stdout: (t) => (out.stdout += t), stderr: (t) => (out.stderr += t) };
    const patch = writePatch(dir, "rule", patchOf(BREAK_RULE));
    const code = await unitBreak(["1", "--criterion", "1", "--patch", patch, "--plan", "plan.md"], io, dir, 50);
    expect(code).toBe(1);
    expect(out.stderr).toBe(`cstack unit break: Another unit commit holds the lock: unit 2, process ${process.pid}.\n`);
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe(ORIGINAL);
    expect(existsSync(markerOf(dir))).toBe(false);
    expect(existsSync(lockOf(dir))).toBe(true);
  });

  it("holds the commit lock while the test runs under the patch", async () => {
    const dir = setup();
    const r = await breakRule(dir, writePatch(dir, "peek", PEEK));
    expect(r.code).toBe(0);
    const held = JSON.parse(readFileSync(join(dir, ".git/lock-seen"), "utf8"));
    expect(held).toMatchObject({ unit: 1, pid: process.pid });
    expect(existsSync(lockOf(dir))).toBe(false);
  });

  it("keeps the marker when a file of the unit does not match the passing run after the patch is removed", async () => {
    const dir = setup();
    const r = await breakRule(dir, writePatch(dir, "tamper", patchOf("rule=on>other=tamper>other=on")));
    expect(r.code).toBe(6);
    expect(existsSync(join(markerOf(dir), "marker.json"))).toBe(true);
    expect(readFileSync(join(markerOf(dir), "files/src/a.ts"), "utf8")).toBe(ORIGINAL);
    expect(existsSync(join(markerOf(dir), "break.patch"))).toBe(true);
    const again = await breakRule(dir, writePatch(dir, "rule", patchOf(BREAK_RULE)));
    expect(again.code).toBe(1);
    expect(again.stderr).toContain("An earlier break of unit 1 did not finish, and these files of the unit differ from its saved passing run:\n  src/b.ts\n");
  });

  it("refuses a break while a marker of another unit of the run differs, and applies nothing", async () => {
    const dir = setup();
    const other = join(dir, ".git/cstack/runs/plan/units/2/break-pending");
    mkdirSync(other, { recursive: true });
    writeFileSync(join(other, "marker.json"), JSON.stringify({ time: new Date().toISOString(), fingerprints: { "src/b.ts": "0" } }));
    const r = await breakRule(dir, writePatch(dir, "rule", patchOf(BREAK_RULE)));
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("cstack unit break: An earlier break of unit 2 did not finish, and these files of the unit differ from its saved passing run:\n  src/b.ts\n");
    expect(r.stderr).toContain(`Run \`cstack marker fix\`, which puts the files back and removes the marker ${other}. Then run this command again. Nothing was applied.\n`);
    expect(r.stderr).not.toContain("delete the folder");
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe(ORIGINAL);
    expect(existsSync(other)).toBe(true);
    expect(existsSync(markerOf(dir))).toBe(false);
    expect(existsSync(saved(dir, "break-1.json"))).toBe(false);
  });
});
