import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runFolder, writeCurrentRun } from "../src/run-state.js";

function repository(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "cstack-hook-")));
  execFileSync("git", ["init", "-b", "main"], { cwd: dir });
  writeFileSync(join(dir, "f.txt"), "x");
  return dir;
}

function capture() {
  const out = { stdout: "", stderr: "" };
  return {
    out,
    io: {
      stdout: (text: string) => void (out.stdout += text),
      stderr: (text: string) => void (out.stderr += text),
    },
  };
}

async function load() {
  return await import("../src/commands/hook-pre-tool-use.js");
}

const PLAN = "docs/plans/p.md";

function runRepository(): string {
  const cwd = repository();
  writeCurrentRun(cwd, PLAN);
  mkdirSync(runFolder(cwd, PLAN), { recursive: true });
  return cwd;
}

const input = (tool = "Bash", toolInput: unknown = { command: "ls" }) =>
  Buffer.from(JSON.stringify({ tool_name: tool, tool_input: toolInput }));

const answer = (decision: string, reason: string) => ({
  hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: decision, permissionDecisionReason: reason },
});

describe("cstack hook pre-tool-use", () => {
  describe("outside a run", () => {
    it("exits with 0 and prints nothing in a repository without a run file", async () => {
      const { hookPreToolUse } = await load();
      const { out, io } = capture();
      const cwd = repository();
      const code = await hookPreToolUse([], io, { cwd, readInput: async () => Buffer.from("{}"), rules: [] });
      expect(code).toBe(0);
      expect(out).toEqual({ stdout: "", stderr: "" });
      // Present, not only absent: a flag is still a usage error.
      const bad = capture();
      expect(await hookPreToolUse(["--x"], bad.io, { cwd, readInput: async () => undefined, rules: [] })).toBe(2);
      expect(bad.out.stderr).toContain("Usage: cstack hook pre-tool-use");
    });

    it("does not read its input", async () => {
      const { hookPreToolUse } = await load();
      const { out, io } = capture();
      let reads = 0;
      const readInput = async (): Promise<Buffer | undefined> => {
        reads += 1;
        throw new Error("stdin must not be read");
      };
      const code = await hookPreToolUse([], io, { cwd: repository(), readInput, rules: [] });
      expect(code).toBe(0);
      expect(reads).toBe(0);
      expect(out).toEqual({ stdout: "", stderr: "" });
    });
  });
  describe("during a run", () => {
    const rule = (name: string, result: unknown) => ({ name, check: () => result });
    async function run(rules: unknown[], cwd = runRepository()) {
      const { hookPreToolUse } = await load();
      const { out, io } = capture();
      const code = await hookPreToolUse([], io, { cwd, readInput: async () => input(), rules: rules as never });
      return { code, out };
    }

    it("gives the deny answer with the reason of a rule that denies", async () => {
      const { code, out } = await run([rule("a", { decision: "deny", reason: "No." })]);
      expect(code).toBe(0);
      expect(JSON.parse(out.stdout)).toEqual(answer("deny", "No."));
      expect(out.stderr).toBe("");
    });

    it("gives the ask answer with the reason of a rule that asks", async () => {
      const { code, out } = await run([rule("a", { decision: "ask", reason: "Sure?" })]);
      expect(code).toBe(0);
      expect(JSON.parse(out.stdout)).toEqual(answer("ask", "Sure?"));
    });

    it("prints nothing and exits with 0 when every rule allows", async () => {
      const ask = await run([rule("a", { decision: "ask", reason: "Sure?" })]);
      expect(ask.out.stdout).not.toBe("");
      const { code, out } = await run([rule("a", { decision: "allow" }), rule("b", { decision: "allow" })]);
      expect(code).toBe(0);
      expect(out).toEqual({ stdout: "", stderr: "" });
    });

    it("gives the deny answer when one rule denies and another asks", async () => {
      const { out } = await run([
        rule("a", { decision: "ask", reason: "Sure?" }),
        rule("b", { decision: "deny", reason: "No." }),
      ]);
      expect(JSON.parse(out.stdout)).toEqual(answer("deny", "No."));
    });

    it("gives the reason of the first rule when two rules deny", async () => {
      const { out } = await run([
        rule("a", { decision: "deny", reason: "First." }),
        rule("b", { decision: "deny", reason: "Second." }),
      ]);
      expect(JSON.parse(out.stdout)).toEqual(answer("deny", "First."));
    });

    it("passes the tool name, the tool input and the run context to each rule", async () => {
      const cwd = runRepository();
      const seen: unknown[] = [];
      const spy = {
        name: "spy",
        check: (call: unknown, context: unknown) => {
          seen.push([call, context]);
          return { decision: "deny", reason: "seen" } as const;
        },
      };
      const { out } = await run([spy], cwd);
      expect(JSON.parse(out.stdout)).toEqual(answer("deny", "seen"));
      const gitDir = join(cwd, ".git");
      expect(seen).toEqual([
        [
          { tool: "Bash", input: { command: "ls" } },
          { cwd, gitDir, commonDir: gitDir, planFile: "p.md", folder: runFolder(cwd, PLAN) },
        ],
      ]);
    });
  });
});
