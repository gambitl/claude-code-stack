import { execFileSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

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
});
