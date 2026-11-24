import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { Io } from "../src/io.js";
import { unitFileHashes } from "../src/unit-test-runs.js";
import { git } from "./helpers/plan-repo.js";

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const approved = readFileSync(new URL("./fixtures/plans/approved.md", import.meta.url), "utf8");

const FILES = ["src/a.ts", "test/a.test.ts"];
const SETTINGS = '{"version":1,"testCommands":{"all":"true","file":"sh {file} {report}","report":"junit"}}';

// The fake test reads src/a.ts. The line `rule=off` makes "rule case" fail, and `other=off` makes "other case" fail.
// A file named tamper-flag makes the test change src/a.ts again, so that the patch cannot be removed.
const FAKE_TEST = `out="$1"
r=passed; grep -q 'rule=off' src/a.ts && r=failed
o=passed; grep -q 'other=off' src/a.ts && o=failed
[ -f tamper-flag ] && echo tampered >> src/a.ts
emit() { if [ "$2" = failed ]; then echo "<testcase name=\\"$1\\"><failure message=\\"x\\"/></testcase>"; else echo "<testcase name=\\"$1\\"/>"; fi; }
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

function writePatch(dir: string, name: string, text: string): string {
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
    expect(r.stderr).toContain("cstack unit break: git apply says:");
    expect(existsSync(saved(dir, "break-1.json"))).toBe(false);
  });

  it("refuses a named case that the report does not hold, and puts the files back", async () => {
    const dir = setup(["rule case", "ghost case"], "ghost case");
    const r = await breakRule(dir, writePatch(dir, "rule", patchOf(BREAK_RULE)));
    expect(r.code).toBe(1);
    expect(r.stderr).toContain('cstack unit break: "ghost case" did not fail under the patch.');
    expect(readFileSync(join(dir, "src/a.ts"), "utf8")).toBe("rule=on\nother=on\n");
    expect(existsSync(saved(dir, "break-1.json"))).toBe(false);
  });

  it("exits with 6 and saves nothing when the files do not match the passing run after the patch is removed", async () => {
    const dir = setup();
    writeFileSync(join(dir, "tamper-flag"), "");
    const r = await breakRule(dir, writePatch(dir, "rule", patchOf(BREAK_RULE)));
    expect(r.code).toBe(6);
    expect(r.stderr).toContain("src/a.ts");
    expect(existsSync(saved(dir, "break-1.json"))).toBe(false);
  });
});
