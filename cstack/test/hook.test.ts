import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { quote } from "../src/settings.js";
import { cstackVersion, runFolder, writeCurrentRun } from "../src/run-state.js";
import type { Answer, KnownRole, RuleResult } from "../src/hook/rule.js";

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

const RUN = "p";

function runRepository(): string {
  const cwd = repository();
  writeCurrentRun(cwd, RUN);
  mkdirSync(runFolder(cwd, RUN), { recursive: true });
  return cwd;
}

// A folder named hook-log.jsonl lets the trace be written and makes only the log fail.
function brokenLog(): string {
  const cwd = runRepository();
  mkdirSync(join(runFolder(cwd, RUN), "hook-log.jsonl"));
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
          { cwd, gitDir, commonDir: gitDir, run: RUN, folder: runFolder(cwd, RUN) },
        ],
      ]);
    });
  });
  describe("a failure", () => {
    const guard = (sentence: string) =>
      `The guard of this cstack run failed, so it cannot check this call. ${sentence} Look at the problem before you answer.`;
    const rule = (name: string, check: () => unknown) => ({ name, check });
    async function attempt(readInput: () => unknown, rules: unknown[] = [], cwd = runRepository()) {
      const { hookPreToolUse } = await load();
      const { out, io } = capture();
      const code = await hookPreToolUse([], io, { cwd, readInput: readInput as never, rules: rules as never });
      return { code, out };
    }
    const invalidJson = () => Buffer.from('{"tool_name": "Bash", SECRET');
    const notAnObject = () => Buffer.from(JSON.stringify({ tool_name: "Bash", tool_input: "ls" }));
    const noInput = () => undefined;
    const readFails = () => {
      throw new Error("boom with SECRET");
    };

    it("asks with a reason when the input is not valid JSON", async () => {
      const { code, out } = await attempt(invalidJson);
      expect(code).toBe(0);
      expect(JSON.parse(out.stdout)).toEqual(answer("ask", guard("Its input is not valid JSON.")));
      expect(out.stdout).not.toContain("SECRET");
      expect(out.stderr).toBe("");
    });

    it("asks when the input is not an object with a tool name and a tool input", async () => {
      const { out } = await attempt(notAnObject);
      expect(JSON.parse(out.stdout)).toEqual(
        answer("ask", guard("Its input is not an object with a tool name and a tool input.")),
      );
    });

    it("asks when it received no input", async () => {
      const { out } = await attempt(noInput);
      expect(JSON.parse(out.stdout)).toEqual(answer("ask", guard("It received no input.")));
    });

    it("asks when reading the input fails", async () => {
      const { code, out } = await attempt(readFails);
      expect(code).toBe(0);
      expect(JSON.parse(out.stdout)).toEqual(answer("ask", guard("It met an unexpected error.")));
      expect(out.stdout).not.toContain("SECRET");
    });

    it("asks with the name of the rule when a rule throws", async () => {
      const boom = rule("no-force-push", () => {
        throw new Error("boom");
      });
      const { code, out } = await attempt(async () => input(), [boom]);
      expect(code).toBe(0);
      expect(JSON.parse(out.stdout)).toEqual(answer("ask", guard("Its rule no-force-push failed.")));
    });

    it("keeps the deny of another rule when a rule throws", async () => {
      const boom = rule("a", () => {
        throw new Error("boom");
      });
      const deny = rule("b", () => ({ decision: "deny", reason: "No." }));
      const { out } = await attempt(async () => input(), [boom, deny]);
      expect(JSON.parse(out.stdout)).toEqual(answer("deny", "No."));
    });

    const unknownAnswer = (name: string) => guard(`Its rule ${name} gave an answer that cstack does not know.`);

    it("asks with the name of the rule when a rule gives an unknown decision", async () => {
      const odd = rule("no-odd", () => ({ decision: "maybe", reason: "?" }));
      const { code, out } = await attempt(async () => input(), [odd]);
      expect(code).toBe(0);
      expect(JSON.parse(out.stdout)).toEqual(answer("ask", unknownAnswer("no-odd")));
    });

    it("asks with the name of the rule when the row of the role gives an unknown decision", async () => {
      const allow = { decision: "allow" };
      const odd = rule("no-odd-row", () => ({
        byRole: { "main session": { decision: "maybe" }, "plugin helper": allow },
      }));
      const { code, out } = await attempt(async () => input(), [odd]);
      expect(code).toBe(0);
      expect(JSON.parse(out.stdout)).toEqual(answer("ask", unknownAnswer("no-odd-row")));
    });

    it("asks with the name of the rule when a rule gives a quote that is not a string", async () => {
      const odd = rule("no-odd-quote", () => ({ decision: "deny", reason: "No.", quote: 5 }));
      const { code, out } = await attempt(async () => input(), [odd]);
      expect(code).toBe(0);
      expect(JSON.parse(out.stdout)).toEqual(answer("ask", unknownAnswer("no-odd-quote")));
    });

    it("asks with the name of the rule when a rule denies without a reason", async () => {
      const bare = rule("no-reason", () => ({ decision: "deny" }));
      const { code, out } = await attempt(async () => input(), [bare]);
      expect(code).toBe(0);
      expect(JSON.parse(out.stdout)).toEqual(answer("ask", unknownAnswer("no-reason")));
    });

    it("asks when git cannot find the folders of the repository", async () => {
      const cwd = realpathSync(mkdtempSync(join(tmpdir(), "cstack-nogit-")));
      const { code, out } = await attempt(async () => input(), [], cwd);
      expect(code).toBe(0);
      expect(JSON.parse(out.stdout)).toEqual(answer("ask", guard("git cannot find the folders of this repository.")));
    });

    function badRunFile(): string {
      const cwd = repository();
      mkdirSync(join(cwd, ".git", "cstack"), { recursive: true });
      writeFileSync(join(cwd, ".git", "cstack", "current-run"), "docs/plans/not a plan.txt\n");
      return cwd;
    }

    const WAY_OUT =
      "The run file of this worktree does not name a usable run. A run file that names a plan file comes from cstack 0.7.0 or earlier. Finish that run with cstack 0.7.0, or delete the file cstack/current-run in the git folder of this worktree.";

    it("asks, with a way out, when the run file does not name a usable run", async () => {
      const { code, out } = await attempt(async () => input(), [], badRunFile());
      expect(code).toBe(0);
      expect(JSON.parse(out.stdout)).toEqual(answer("ask", guard(WAY_OUT)));
    });

    it("asks, with a way out, when the run file names a plan file of cstack 0.7.0", async () => {
      const cwd = repository();
      mkdirSync(join(cwd, ".git", "cstack"), { recursive: true });
      writeFileSync(join(cwd, ".git", "cstack", "current-run"), "x.md\n");
      const { code, out } = await attempt(async () => input(), [], cwd);
      expect(code).toBe(0);
      expect(JSON.parse(out.stdout)).toEqual(answer("ask", guard(WAY_OUT)));
    });

    it("never ends with a silent allow after a failure", async () => {
      const allow = rule("ok", () => ({ decision: "allow" }));
      const boom = rule("boom", () => {
        throw new Error("boom");
      });
      const failures = [
        () => attempt(invalidJson, [allow]),
        () => attempt(notAnObject, [allow]),
        () => attempt(noInput, [allow]),
        () => attempt(readFails, [allow]),
        () => attempt(async () => input(), [allow, boom]),
        () => attempt(async () => input(), [allow], realpathSync(mkdtempSync(join(tmpdir(), "cstack-nogit-")))),
        () => attempt(async () => input(), [allow], badRunFile()),
      ];
      expect(failures).toHaveLength(7);
      for (const failure of failures) {
        const { code, out } = await failure();
        expect(code).toBe(0);
        const lines = out.stdout.split("\n").filter((line) => line !== "");
        expect(lines).toHaveLength(1);
        const parsed = JSON.parse(lines[0]!) as { hookSpecificOutput: { permissionDecision: string } };
        expect(parsed.hookSpecificOutput.permissionDecision).toBe("ask");
      }
    });

    it("reads an input larger than 65,536 bytes in full", async () => {
      const { readStdin } = await import("../src/commands/report-submit.js");
      const whole = input("Bash", { command: "a".repeat(69_900) });
      const chunks: Buffer[] = [];
      for (let at = 0; at < whole.length; at += 1000) chunks.push(whole.subarray(at, at + 1000));
      expect(chunks.length).toBeGreaterThanOrEqual(70);
      const measure = rule("len", () => undefined);
      measure.check = ((call: { input: { command: string } }) => ({
        decision: "deny",
        reason: `length ${call.input.command.length}`,
      })) as never;
      const { out } = await attempt(() => readStdin(Readable.from(chunks), Infinity), [measure]);
      expect(JSON.parse(out.stdout)).toEqual(answer("deny", "length 69900"));
    });

    it("reads an input larger than 65,536 bytes in full from the standard input of the command line", async () => {
      const { HANDLERS } = await import("../src/cli.js");
      const cwd = runRepository();
      const stdin = Object.getOwnPropertyDescriptor(process, "stdin")!;
      const handle = async (bytes: Buffer) => {
        // Small chunks, as a pipe gives them, so that a limit on the size would stop the reading early.
        const chunks: Buffer[] = [];
        for (let at = 0; at < bytes.length; at += 1000) chunks.push(bytes.subarray(at, at + 1000));
        Object.defineProperty(process, "stdin", { value: Readable.from(chunks), configurable: true });
        const { out, io } = capture();
        const code = await HANDLERS.hook!(["pre-tool-use"], io);
        return { code, out };
      };
      const cwdSpy = vi.spyOn(process, "cwd").mockReturnValue(cwd);
      try {
        // A cut input is not valid JSON, so it would give an "ask".
        const cut = await handle(input("Bash", { command: "a".repeat(69_900) }).subarray(0, 65_537));
        expect(JSON.parse(cut.out.stdout).hookSpecificOutput.permissionDecision).toBe("ask");
        const whole = await handle(input("Bash", { command: "a".repeat(69_900) }));
        expect(whole.code).toBe(0);
        expect(whole.out).toEqual({ stdout: "", stderr: "" });
      } finally {
        cwdSpy.mockRestore();
        Object.defineProperty(process, "stdin", stdin);
      }
    });
  });

  describe("the role of the agent", () => {
    const table = {
      name: "t",
      check: () => ({
        byRole: {
          "main session": { decision: "deny", reason: "main" },
          "plugin helper": { decision: "deny", reason: "helper" },
        },
      }),
    };
    async function roleRun(fields: Record<string, unknown>, rules: unknown[] = [table]) {
      const { hookPreToolUse } = await load();
      const { out, io } = capture();
      const raw = Buffer.from(JSON.stringify({ tool_name: "Bash", tool_input: { command: "ls" }, ...fields }));
      await hookPreToolUse([], io, { cwd: runRepository(), readInput: async () => raw, rules: rules as never });
      return JSON.parse(out.stdout) as ReturnType<typeof answer>;
    }
    const reasonOf = (a: ReturnType<typeof answer>) => a.hookSpecificOutput.permissionDecisionReason;
    const UNKNOWN = "cstack cannot tell which agent made this call, so its rule t cannot decide. Look at the call before you answer.";

    it("uses the main session answer when neither agent_type nor agent_id is present", async () => {
      expect(reasonOf(await roleRun({}))).toBe("main");
    });
    it("uses the plugin helper answer for the old executor and implementer types", async () => {
      for (const agent_type of ["resolve-issue:executor", "resolve-issue:implementer", "resolve-issue:implementer-escalation"]) {
        expect(reasonOf(await roleRun({ agent_type, agent_id: "a" }))).toBe("helper");
      }
    });
    it("uses the plugin helper answer for another resolve-issue agent", async () => {
      expect(reasonOf(await roleRun({ agent_type: "resolve-issue:code-reviewer", agent_id: "a" }))).toBe("helper");
    });
    it("asks when agent_type is missing and agent_id is present", async () => {
      const a = await roleRun({ agent_id: "a", permission_mode: "auto" });
      expect(a.hookSpecificOutput.permissionDecision).toBe("ask");
      expect(reasonOf(a)).toBe(UNKNOWN);
    });
    it("asks when agent_type is not known", async () => {
      const a = await roleRun({ agent_type: "Explore", agent_id: "a", permission_mode: "auto" });
      expect(a.hookSpecificOutput.permissionDecision).toBe("ask");
      expect(reasonOf(a)).toBe(UNKNOWN);
    });
    const five = {
      "main session": { decision: "deny", reason: "main" },
      builder: { decision: "deny", reason: "builder" },
      "CTO advisor": { decision: "deny", reason: "cto" },
      "independent reviewer": { decision: "deny", reason: "reviewer" },
      "plugin helper": { decision: "deny", reason: "helper" },
    };
    const fiveRows = { name: "t", check: () => ({ byRole: five }) };
    it("gives the builder, the CTO advisor and the independent reviewer their own rows", async () => {
      const types: [string, string][] = [
        ["resolve-issue:builder", "builder"],
        ["resolve-issue:cto-review", "cto"],
        ["resolve-issue:pr-reviewer", "reviewer"],
        ["resolve-issue:code-reviewer", "helper"],
      ];
      for (const [agent_type, reason] of types) {
        expect(reasonOf(await roleRun({ agent_type, agent_id: "a" }, [fiveRows]))).toBe(reason);
      }
      expect(reasonOf(await roleRun({}, [fiveRows]))).toBe("main");
    });
    it("gives the otherAgent refusal to an unknown agent", async () => {
      const refuse = { name: "t", check: () => ({ byRole: five, otherAgent: { decision: "deny", reason: "other" } }) };
      for (const fields of [{ agent_type: "general-purpose", agent_id: "a" }, { agent_type: "Explore", agent_id: "a" }, { agent_id: "a" }]) {
        const a = await roleRun(fields, [refuse]);
        expect(a.hookSpecificOutput.permissionDecision).toBe("deny");
        expect(reasonOf(a)).toBe("other");
      }
      expect(reasonOf(await roleRun({ agent_type: "resolve-issue:builder", agent_id: "a" }, [refuse]))).toBe("builder");
    });
    it("still asks an unknown agent when the table has no otherAgent", async () => {
      for (const fields of [{ agent_type: "general-purpose", agent_id: "a", permission_mode: "auto" }, { agent_id: "a", permission_mode: "auto" }]) {
        expect(reasonOf(await roleRun(fields, [fiveRows]))).toBe(UNKNOWN);
      }
    });
    it("asks when otherAgent is not a deny with a string reason and an optional string quote", async () => {
      const bad: unknown[] = [
        { decision: "allow" },
        { decision: "ask", reason: "x" },
        { decision: "deny", reason: 3 },
        { decision: "deny", reason: "x", quote: 3 },
      ];
      for (const otherAgent of bad) {
        const rule = { name: "t", check: () => ({ byRole: five, otherAgent }) };
        const a = await roleRun({ agent_type: "Explore", agent_id: "a", permission_mode: "auto" }, [rule]);
        expect(a.hookSpecificOutput.permissionDecision).toBe("ask");
        expect(reasonOf(a)).toContain("Its rule t gave an answer that cstack does not know.");
      }
    });
    it("refuses an otherAgent that is not a deny at compile time", () => {
      const deny: Answer = { decision: "deny", reason: "x" };
      const rows: Record<KnownRole, Answer> = { "main session": deny, builder: deny, "CTO advisor": deny, "independent reviewer": deny, "plugin helper": deny };
      // @ts-expect-error otherAgent can only be a "deny", so npm run typecheck fails if the type accepts an "allow".
      const allow: RuleResult = { byRole: rows, otherAgent: { decision: "allow" } };
      // @ts-expect-error otherAgent can only be a "deny", so npm run typecheck fails if the type accepts an "ask".
      const ask: RuleResult = { byRole: rows, otherAgent: { decision: "ask", reason: "x" } };
      const refuse: RuleResult = { byRole: rows, otherAgent: { decision: "deny", reason: "x" } };
      expect([allow, ask, refuse]).toHaveLength(3);
    });
    it("uses the answer of a table whose rows all agree when the role is unknown", async () => {
      const same = { decision: "deny", reason: "same" };
      const agree = { name: "t", check: () => ({ byRole: { "main session": same, "plugin helper": same } }) };
      expect(reasonOf(await roleRun({ agent_id: "a" }, [agree]))).toBe("same");
    });
  });
  describe("the permission mode", () => {
    const PREFIX =
      "cstack cannot be sure that the user would see a prompt from this agent in its permission mode, so the guard refuses the call instead of asking. Stop and report this refusal. The guard would have asked: ";
    const asking = (extra: Record<string, unknown> = {}) => ({ name: "r1", check: () => ({ decision: "ask", reason: "Sure?", ...extra }) });
    async function modeRun(fields: Record<string, unknown>, rules: unknown[] = [asking()], cwd = runRepository()) {
      const { hookPreToolUse } = await load();
      const { out, io } = capture();
      const raw = Buffer.from(JSON.stringify({ tool_name: "Bash", tool_input: { command: "ls" }, ...fields }));
      await hookPreToolUse([], io, { cwd, readInput: async () => raw, rules: rules as never });
      return { out, answer: JSON.parse(out.stdout) as ReturnType<typeof answer>, cwd };
    }
    const SUB = { agent_type: "resolve-issue:implementer", agent_id: "a" };

    it("denies the ask of a sub-agent in bypass mode, with the reason of the ask", async () => {
      const { answer: a } = await modeRun({ ...SUB, permission_mode: "bypassPermissions" });
      expect(a).toEqual(answer("deny", `${PREFIX}Sure?`));
    });

    it("denies the ask of a sub-agent whose input has no permission mode", async () => {
      const { answer: a } = await modeRun({ ...SUB });
      expect(a).toEqual(answer("deny", `${PREFIX}Sure?`));
      const unknown = await modeRun({ agent_id: "a" });
      expect(unknown.answer.hookSpecificOutput.permissionDecision).toBe("deny");
    });

    it("keeps the ask of a sub-agent in default, acceptEdits and auto modes", async () => {
      expect((await modeRun({ ...SUB, permission_mode: "bypassPermissions" })).answer.hookSpecificOutput.permissionDecision).toBe("deny");
      for (const mode of ["default", "acceptEdits", "auto"]) {
        const { answer: a } = await modeRun({ ...SUB, permission_mode: mode });
        expect(a).toEqual(answer("ask", "Sure?"));
      }
    });

    it("keeps the ask of the main session in bypass mode", async () => {
      expect((await modeRun({ ...SUB, permission_mode: "bypassPermissions" })).answer.hookSpecificOutput.permissionDecision).toBe("deny");
      const { answer: a } = await modeRun({ permission_mode: "bypassPermissions" });
      expect(a).toEqual(answer("ask", "Sure?"));
    });

    it("denies the ask of a log that cannot be written for a sub-agent in bypass mode", async () => {
      const cwd = brokenLog();
      const deny = { name: "r1", check: () => ({ decision: "deny", reason: "No." }) };
      const { answer: a } = await modeRun({ ...SUB, permission_mode: "bypassPermissions" }, [deny], cwd);
      expect(a).toEqual(
        answer(
          "deny",
          `${PREFIX}The guard of this cstack run cannot write its log, so it asks you instead. Its rule r1 answered "deny": No.`,
        ),
      );
    });

    it("writes the deny into the log with the quoted part masked", async () => {
      const { cwd, answer: a } = await modeRun(
        { ...SUB, permission_mode: "bypassPermissions" },
        [asking({ quote: "git -C private-folder stash" })],
      );
      expect(a.hookSpecificOutput.permissionDecisionReason).toBe(
        `${PREFIX}Sure? It matched this part of the command: "git -C private-folder stash".`,
      );
      const text = readFileSync(join(runFolder(cwd, RUN), "hook-log.jsonl"), "utf8");
      const line = JSON.parse(text.trim()) as Record<string, string>;
      expect(line.decision).toBe("deny");
      expect(line.reason).toBe(`${PREFIX}Sure? It matched this part of the command: [masked].`);
      expect(text).not.toContain("private-folder");
    });
  });
  describe("the log", () => {
    const rule = (name: string, result: unknown) => ({ name, check: (call: { tool: string }) => (call.tool === "Read" ? { decision: "allow" } : result) });
    async function logRun(rules: unknown[], raw: Buffer | undefined, cwd = runRepository()) {
      const { hookPreToolUse } = await load();
      const { out, io } = capture();
      await hookPreToolUse([], io, { cwd, readInput: async () => raw, rules: rules as never });
      const file = join(runFolder(cwd, RUN), "hook-log.jsonl");
      const lines = existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean) : [];
      return { out, lines: lines.map((l) => JSON.parse(l) as Record<string, string>), raw: lines };
    }
    const withAgent = (fields: Record<string, unknown>, tool = "Bash") =>
      Buffer.from(JSON.stringify({ tool_name: tool, tool_input: { command: "ls" }, ...fields }));

    it("adds one line to the log for each deny and each ask", async () => {
      const cwd = runRepository();
      await logRun([rule("a", { decision: "deny", reason: "No." })], input(), cwd);
      const { lines } = await logRun([rule("b", { decision: "ask", reason: "Sure?" })], input(), cwd);
      expect(lines.map((l) => l.decision)).toEqual(["deny", "ask"]);
    });

    it("writes the time, the agent, the tool, the rule, the decision and the reason", async () => {
      const { lines } = await logRun(
        [rule("r1", { decision: "deny", reason: "No." })],
        withAgent({ agent_type: "resolve-issue:executor", agent_id: "a" }),
      );
      expect(lines).toHaveLength(1);
      const { time, ...rest } = lines[0]!;
      expect(time).toMatch(/^\d{4}-\d{2}-\d{2}/);
      expect(rest).toEqual({ agent: "resolve-issue:executor", tool: "Bash", rule: "r1", decision: "deny", reason: "No." });
      const main = await logRun([rule("r1", { decision: "deny", reason: "No." })], withAgent({}));
      expect(main.lines[0]!.agent).toBe("main session");
      const unknown = await logRun([rule("r1", { decision: "deny", reason: "No." })], withAgent({ agent_id: "a" }));
      expect(unknown.lines[0]!.agent).toBe("unknown agent");
    });

    it("writes no line for a call that every rule allows", async () => {
      const cwd = runRepository();
      const rules = [rule("a", { decision: "deny", reason: "No." })];
      await logRun(rules, input("Bash"), cwd);
      const { out, lines } = await logRun(rules, input("Read"), cwd);
      expect(out.stdout).toBe("");
      expect(lines).toHaveLength(1);
      expect(lines[0]!.tool).toBe("Bash");
    });

    it("logs a failure under the rule guard", async () => {
      const { lines, out } = await logRun([], Buffer.from("not json"));
      expect(JSON.parse(out.stdout).hookSpecificOutput.permissionDecision).toBe("ask");
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatchObject({
        agent: "unknown agent",
        tool: "unknown tool",
        rule: "guard",
        decision: "ask",
        reason: JSON.parse(out.stdout).hookSpecificOutput.permissionDecisionReason,
      });
    });

    const QUOTING = { decision: "deny", reason: "No.", quote: "git -C private-folder stash" };
    const QUOTED = 'It matched this part of the command: "git -C private-folder stash".';

    it("prints the quoted part of a rule and writes [masked] in its place in the log", async () => {
      const { out, raw, lines } = await logRun([rule("r1", QUOTING)], input());
      expect(JSON.parse(out.stdout)).toEqual(answer("deny", `No. ${QUOTED}`));
      expect(lines[0]!.reason).toBe("No. It matched this part of the command: [masked].");
      expect(raw.join("\n")).not.toContain("private-folder");
    });

    it("keeps the quoted part in the ask when the log cannot be written", async () => {
      const cwd = brokenLog();
      const { hookPreToolUse } = await load();
      const { out, io } = capture();
      await hookPreToolUse([], io, { cwd, readInput: async () => input(), rules: [rule("r1", QUOTING)] as never });
      expect(JSON.parse(out.stdout)).toEqual(
        answer(
          "ask",
          `The guard of this cstack run cannot write its log, so it asks you instead. Its rule r1 answered "deny": No. ${QUOTED}`,
        ),
      );
    });

    it("asks and repeats the reason of the rule when the log cannot be written", async () => {
      const cwd = brokenLog();
      const { hookPreToolUse } = await load();
      const { out, io } = capture();
      await hookPreToolUse([], io, {
        cwd,
        readInput: async () => input(),
        rules: [{ name: "r1", check: () => ({ decision: "deny", reason: "No." }) }] as never,
      });
      expect(JSON.parse(out.stdout)).toEqual(
        answer(
          "ask",
          'The guard of this cstack run cannot write its log, so it asks you instead. Its rule r1 answered "deny": No.',
        ),
      );
    });
  });

  describe("the trace", () => {
    const SENTENCE = "The guard of this cstack run cannot write its trace in the run folder, so it asks you instead.";
    const SUB = { agent_type: "resolve-issue:implementer", agent_id: "a" };
    async function traceRun(cwd: string, rules: unknown[] = [], fields: Record<string, unknown> = {}) {
      const { hookPreToolUse } = await load();
      const { out, io } = capture();
      const raw = Buffer.from(JSON.stringify({ tool_name: "Bash", tool_input: { command: "ls" }, ...fields }));
      await hookPreToolUse([], io, { cwd, readInput: async () => raw, rules: rules as never });
      return out;
    }
    const traceFile = (cwd: string) => join(runFolder(cwd, RUN), "hook-trace.json");

    it("writes hook-trace.json with the time and the version of cstack at the first call of a run, and keeps it at a later call", async () => {
      const cwd = runRepository();
      const first = await traceRun(cwd);
      expect(first.stdout).toBe("");
      const text = readFileSync(traceFile(cwd), "utf8");
      const trace = JSON.parse(text) as Record<string, unknown>;
      expect(trace.version).toBe(cstackVersion());
      expect(typeof trace.time).toBe("string");
      const second = await traceRun(cwd);
      expect(second.stdout).toBe("");
      expect(readFileSync(traceFile(cwd), "utf8")).toBe(text);
    });

    it("writes no trace outside a run, and writes one during a run", async () => {
      const cwd = repository();
      const out = await traceRun(cwd);
      expect(out.stdout).toBe("");
      expect(existsSync(join(cwd, ".git", "cstack"))).toBe(false);
      const run = runRepository();
      await traceRun(run);
      expect(existsSync(traceFile(run))).toBe(true);
    });

    it("asks the main session when the trace cannot be written, and repeats the answer of the rule", async () => {
      const cwd = repository();
      writeCurrentRun(cwd, RUN);
      const out = await traceRun(cwd, [{ name: "r1", check: () => ({ decision: "deny", reason: "No." }) }]);
      expect(JSON.parse(out.stdout)).toEqual(answer("ask", `${SENTENCE} Its rule r1 answered "deny": No.`));
    });

    it("asks the main session when the trace cannot be written, even when every rule allows", async () => {
      const cwd = repository();
      writeCurrentRun(cwd, RUN);
      const out = await traceRun(cwd);
      expect(JSON.parse(out.stdout)).toEqual(answer("ask", SENTENCE));
    });

    it("denies a sub-agent in bypass mode when the trace cannot be written", async () => {
      const cwd = repository();
      writeCurrentRun(cwd, RUN);
      const out = await traceRun(cwd, [], { ...SUB, permission_mode: "bypassPermissions" });
      const prefix =
        "cstack cannot be sure that the user would see a prompt from this agent in its permission mode, so the guard refuses the call instead of asking. Stop and report this refusal. The guard would have asked: ";
      expect(JSON.parse(out.stdout)).toEqual(answer("deny", `${prefix}${SENTENCE}`));
    });

    it("writes the failure of the trace into the log under the rule guard", async (ctx) => {
      if (process.getuid?.() === 0) return ctx.skip();
      const cwd = runRepository();
      const folder = runFolder(cwd, RUN);
      writeFileSync(join(folder, "hook-log.jsonl"), "");
      chmodSync(folder, 0o555);
      try {
        const out = await traceRun(cwd);
        expect(JSON.parse(out.stdout)).toEqual(answer("ask", SENTENCE));
        const lines = readFileSync(join(folder, "hook-log.jsonl"), "utf8").split("\n").filter(Boolean);
        expect(lines).toHaveLength(1);
        expect(JSON.parse(lines[0]!)).toMatchObject({ rule: "guard", decision: "ask", reason: SENTENCE });
      } finally {
        chmodSync(folder, 0o755);
      }
    });
  });

  describe("the git rules", () => {
    const WHYS = {
      stash:
        "This cstack run refuses `git stash`, because every worktree of the repository shares the stash, so another run could take the changes. Keep your changes in the worktree. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.",
      amend:
        "This cstack run refuses `git commit --amend`, because it rewrites a commit that cstack may already have recorded. Make a new commit instead. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.",
      clean:
        "This cstack run refuses `git clean`, because it deletes untracked files, such as `node_modules` or the new files of the work. Delete each stray file with `rm -- <file>` instead. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.",
      restore:
        "This cstack run refuses `git restore .`, because it throws away every change of the worktree, the work of the run included. Restore each file with `git restore -- <file>` instead. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.",
      checkout:
        "This cstack run refuses `git checkout .`, because it throws away every change of the worktree, the work of the run included. Restore each file with `git restore -- <file>` instead. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.",
      reset:
        "This cstack run refuses `git reset --hard`, because it throws away the uncommitted work and can move the branch away from the commits that cstack recorded. Restore each file with `git restore -- <file>` instead. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.",
    };
    const IMPLEMENTER = { agent_type: "resolve-issue:implementer", agent_id: "a", permission_mode: "auto" };
    async function gitRun(command: string, fields: Record<string, unknown> = {}, tool = "Bash", toolInput: unknown = { command }, cwd = runRepository()) {
      const { hookPreToolUse } = await load();
      const { RULES } = await import("../src/hook/rules.js");
      const { out, io } = capture();
      const raw = Buffer.from(JSON.stringify({ tool_name: tool, tool_input: toolInput, ...fields }));
      await hookPreToolUse([], io, { cwd, readInput: async () => raw, rules: RULES });
      const file = join(runFolder(cwd, RUN), "hook-log.jsonl");
      return {
        out,
        log: existsSync(file) ? readFileSync(file, "utf8") : "",
        answer: out.stdout === "" ? undefined : (JSON.parse(out.stdout) as ReturnType<typeof answer>).hookSpecificOutput,
      };
    }
    const denied = (r: { answer?: { permissionDecision: string; permissionDecisionReason: string } }, why: string) => {
      expect(r.answer?.permissionDecision).toBe("deny");
      expect(r.answer?.permissionDecisionReason.startsWith(`${why} It matched this part of the command: `)).toBe(true);
    };

    it("denies git stash of an implementer with its reason", async () => {
      denied(await gitRun("git stash", IMPLEMENTER), WHYS.stash);
      denied(await gitRun("git stash pop", IMPLEMENTER), WHYS.stash);
      expect((await gitRun("git status", IMPLEMENTER)).answer).toBeUndefined();
    });

    it("denies git commit --amend with its reason", async () => {
      denied(await gitRun("git commit --amend -m x", IMPLEMENTER), WHYS.amend);
      expect((await gitRun("git commit -m x", { ...IMPLEMENTER, agent_type: "resolve-issue:executor" })).answer).toBeUndefined();
    });

    it("denies git clean with its reason", async () => {
      denied(await gitRun("git clean -fd", IMPLEMENTER), WHYS.clean);
      denied(await gitRun("git clean", IMPLEMENTER), WHYS.clean);
      expect((await gitRun("git status", IMPLEMENTER)).answer).toBeUndefined();
    });

    it("denies git restore . with its reason", async () => {
      denied(await gitRun("git restore .", IMPLEMENTER), WHYS.restore);
      denied(await gitRun("git restore :/", IMPLEMENTER), WHYS.restore);
      expect((await gitRun("git restore -- a.txt", IMPLEMENTER)).answer).toBeUndefined();
      expect((await gitRun("git restore --staged ./", IMPLEMENTER)).answer).toBeUndefined();
    });

    it("denies git checkout . with its reason", async () => {
      for (const c of ["git checkout .", "git checkout -- .", "git checkout HEAD -- .", "git checkout ./", "git checkout :/"]) {
        denied(await gitRun(c, IMPLEMENTER), WHYS.checkout);
      }
      expect((await gitRun("git checkout -- a.txt", IMPLEMENTER)).answer).toBeUndefined();
      expect((await gitRun("git checkout main", IMPLEMENTER)).answer).toBeUndefined();
    });

    it("allows git restore --staged . but still denies git restore . with the worktree", async () => {
      for (const c of ["git restore --staged .", "git restore -S .", "git restore --staged ./", "git restore --staged :/"]) {
        expect((await gitRun(c, IMPLEMENTER)).answer).toBeUndefined();
      }
      for (const c of ["git restore --staged --worktree .", "git restore -SW .", "git restore -S -W .", "git restore --staged --work .", "git restore -sSTABLE .", "git restore ."]) {
        denied(await gitRun(c, IMPLEMENTER), WHYS.restore);
      }
    });

    it("denies git reset --hard with its reason", async () => {
      denied(await gitRun("git reset --hard HEAD~1", IMPLEMENTER), WHYS.reset);
      expect((await gitRun("git reset --soft HEAD~1", IMPLEMENTER)).answer).toBeUndefined();
    });

    it("denies git stash inside cd x && git stash", async () => {
      denied(await gitRun("cd x && git stash", IMPLEMENTER), WHYS.stash);
      denied(await gitRun("ls; (git stash)", IMPLEMENTER), WHYS.stash);
      expect((await gitRun("cd x && ls", IMPLEMENTER)).answer).toBeUndefined();
    });

    it("denies the unsafe git commands for the main session, a plugin helper such as the executor, and an unknown agent", async () => {
      const roles = [
        {},
        { agent_type: "resolve-issue:executor", agent_id: "a", permission_mode: "auto" },
        { agent_type: "resolve-issue:code-reviewer", agent_id: "a", permission_mode: "auto" },
        { agent_id: "a", permission_mode: "auto" },
      ];
      for (const fields of roles) denied(await gitRun("git stash", fields), WHYS.stash);
      expect((await gitRun("git status", roles[3])).answer).toBeUndefined();
    });

    it("finds git after env, after git options and through a path that ends with /git", async () => {
      denied(await gitRun("env GIT_X=1 git stash", IMPLEMENTER), WHYS.stash);
      denied(await gitRun("git -C sub -c a=b --no-pager stash", IMPLEMENTER), WHYS.stash);
      denied(await gitRun("/usr/bin/git stash", IMPLEMENTER), WHYS.stash);
      denied(await gitRun("FOO=1 git --git-dir x --work-tree y reset --hard", IMPLEMENTER), WHYS.reset);
      expect((await gitRun("/usr/bin/mygit stash", IMPLEMENTER)).answer).toBeUndefined();
      expect((await gitRun("git -C stash status", IMPLEMENTER)).answer).toBeUndefined();
    });

    it("allows git status, git restore of one file and a message that names git stash, but denies git stash", async () => {
      expect((await gitRun("git status", IMPLEMENTER)).answer).toBeUndefined();
      expect((await gitRun("git restore -- a.txt", IMPLEMENTER)).answer).toBeUndefined();
      expect((await gitRun('echo "git stash"', IMPLEMENTER)).answer).toBeUndefined();
      expect((await gitRun("git log --grep 'git stash'", IMPLEMENTER)).answer).toBeUndefined();
      denied(await gitRun("git stash", IMPLEMENTER), WHYS.stash);
    });

    it("allows a call of another tool whose input names git stash, but denies the Bash call", async () => {
      expect((await gitRun("", IMPLEMENTER, "Read", { command: "git stash", file_path: "git stash" })).answer).toBeUndefined();
      expect((await gitRun("", IMPLEMENTER, "Bash", { command: 5 })).answer).toBeUndefined();
      denied(await gitRun("git stash", IMPLEMENTER), WHYS.stash);
    });

    it("quotes the matched git command for the user and masks it in the log", async () => {
      const r = await gitRun("git -C private-folder stash", IMPLEMENTER);
      denied(r, WHYS.stash);
      expect(r.answer?.permissionDecisionReason).toContain("private-folder");
      expect(r.log).toContain("[masked]");
      expect(r.log).not.toContain("private-folder");
    });

    const PUSH_DENY =
      "Only `cstack publish` pushes during a cstack run, so this run refuses `git push`. The branch is pushed once, when the run reaches its publish phase. If you cannot go on without a push, stop and report the refusal, and do not try another form of the command.";
    const EXECUTOR = { agent_type: "resolve-issue:executor", agent_id: "a", permission_mode: "auto" };

    it("denies a push of the main session, of a plugin helper and of an unknown caller in auto mode", async () => {
      const callers = [
        { permission_mode: "auto" },
        EXECUTOR,
        IMPLEMENTER,
        { agent_type: "resolve-issue:code-reviewer", agent_id: "a", permission_mode: "auto" },
        { agent_id: "a", permission_mode: "auto" },
      ];
      for (const fields of callers) {
        const r = await gitRun("git push origin HEAD", fields);
        expect(r.answer?.permissionDecision).toBe("deny");
        expect(r.answer?.permissionDecisionReason).toBe(`${PUSH_DENY} It matched this part of the command: \"git push origin HEAD\".`);
        expect(r.log).toContain("[masked]");
      }
      denied(await gitRun("git -C sub push --force", {}), PUSH_DENY);
      expect((await gitRun("git pull", IMPLEMENTER)).answer).toBeUndefined();
      expect((await gitRun("git status", EXECUTOR)).answer).toBeUndefined();
    });

    it("denies a push in bypass mode and never asks", async () => {
      for (const fields of [{}, EXECUTOR, { agent_id: "a" }]) {
        const r = await gitRun("git push", { ...fields, permission_mode: "bypassPermissions" });
        expect(r.answer?.permissionDecision).toBe("deny");
        expect(r.answer?.permissionDecisionReason).toContain(PUSH_DENY);
      }
    });

    const ESCALATION = { agent_type: "resolve-issue:implementer-escalation", agent_id: "a", permission_mode: "auto" };

    it("allows git add and git commit of an implementer and of the escalation implementer, and still denies their git commit --amend and git stash during a run", async () => {
      for (const agent of [IMPLEMENTER, ESCALATION]) {
        expect((await gitRun("git add a.txt", agent)).answer).toBeUndefined();
        expect((await gitRun('git commit --trailer "Cstack-Unit: 1" -m x -- a.txt', agent)).answer).toBeUndefined();
        expect((await gitRun("git add a.txt && git commit -m x", agent)).answer).toBeUndefined();
        denied(await gitRun("git commit --amend -m x", agent), WHYS.amend);
        denied(await gitRun("git stash", agent), WHYS.stash);
      }
    });

    it("allows git commit of an agent of unknown role in auto mode without asking", async () => {
      expect((await gitRun("git commit -m x", { agent_id: "a", permission_mode: "auto" })).answer).toBeUndefined();
      denied(await gitRun("git stash", { agent_id: "a", permission_mode: "auto" }), WHYS.stash);
    });

    it("allows git stash outside a run and denies it during a run", async () => {
      const outside = await gitRun("git stash", IMPLEMENTER, "Bash", { command: "git stash" }, repository());
      expect(outside.out).toEqual({ stdout: "", stderr: "" });
      denied(await gitRun("git stash", IMPLEMENTER), WHYS.stash);
    });
  });
  describe("the run records", () => {
    const WRITE_REASON =
      "This cstack run refuses an Edit or a Write in the folder of its run records. Only cstack writes those records, when it checks the tests, the phases and the hook. Read a record with the Read tool, and let the cstack commands change it. Only the lead session and the builder store the page of the run. They write a draft in a folder of its own outside the worktree, then run `cstack page save <file>`. If you cannot go on without it, stop and report the refusal, and do not try another way.";
    const BASH_REASON =
      "This cstack run refuses a shell command that names the folder of its run records, unless the whole call is one cstack command. Only cstack writes those records, when it checks the tests, the phases and the hook. Read a record with the Read tool instead. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.";
    async function recordRun(tool: string, toolInput: unknown, cwd: string, fields: Record<string, unknown> = {}) {
      const { hookPreToolUse } = await load();
      const { RULES } = await import("../src/hook/rules.js");
      const { out, io } = capture();
      const raw = Buffer.from(JSON.stringify({ tool_name: tool, tool_input: toolInput, ...fields }));
      await hookPreToolUse([], io, { cwd, readInput: async () => raw, rules: RULES });
      const file = join(runFolder(cwd, RUN), "hook-log.jsonl");
      return {
        log: existsSync(file) ? readFileSync(file, "utf8") : "",
        answer: out.stdout === "" ? undefined : (JSON.parse(out.stdout) as ReturnType<typeof answer>).hookSpecificOutput,
      };
    }
    const bash = (command: string, cwd: string, fields: Record<string, unknown> = {}) => recordRun("Bash", { command }, cwd, fields);
    const write = (file_path: unknown, cwd: string, fields: Record<string, unknown> = {}) => recordRun("Write", { file_path, content: "x" }, cwd, fields);
    const refused = (r: { answer?: { permissionDecision: string; permissionDecisionReason: string } }, why: string) => {
      expect(r.answer?.permissionDecision).toBe("deny");
      expect(r.answer?.permissionDecisionReason.startsWith(`${why} It matched this part of the command: `)).toBe(true);
    };

    it("denies a Write to a run record of the common git folder, also from a linked worktree", async () => {
      const cwd = runRepository();
      execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qam", "init", "--allow-empty"], { cwd });
      const linked = join(realpathSync(mkdtempSync(join(tmpdir(), "cstack-hook-wt-"))), "wt");
      execFileSync("git", ["worktree", "add", "-q", "-b", "other", linked], { cwd });
      writeCurrentRun(linked, RUN);
      const record = join(cwd, ".git", "cstack", "runs", "p", "units", "1", "green.json");
      mkdirSync(join(cwd, ".git", "cstack", "runs", "p", "units", "1"), { recursive: true });
      refused(await write(record, linked), WRITE_REASON);
      refused(await write(record, cwd), WRITE_REASON);
      expect((await write("src/a.ts", linked)).answer).toBeUndefined();
    });

    it("denies an Edit of the run file through a relative path or a symbolic link, and allows a Write outside the run records", async () => {
      const cwd = runRepository();
      refused(await recordRun("Edit", { file_path: ".git/cstack/current-run", old_string: "a", new_string: "b" }, cwd), WRITE_REASON);
      symlinkSync(join(cwd, ".git", "cstack"), join(cwd, "link"));
      refused(await write("link/runs/p/state.json", cwd), WRITE_REASON);
      expect((await write("notes/cstack.md", cwd)).answer).toBeUndefined();
      expect((await write(42, cwd)).answer).toBeUndefined();
      if (existsSync(join(cwd, ".GIT"))) refused(await write(".GIT/CSTACK/runs/p/state.json", cwd), WRITE_REASON);
    });

    it("names cstack page save in the refusal of a Write of the page of the run", async () => {
      const cwd = runRepository();
      const page = join(runFolder(cwd, RUN), "page", "page.md");
      const r = await write(page, cwd);
      refused(r, WRITE_REASON);
      expect(r.answer?.permissionDecisionReason).toContain("cstack page save");
    });

    it("denies a shell command that writes a run record, and allows one cstack command", async () => {
      const cwd = runRepository();
      refused(await bash("echo {} > .git/cstack/runs/x/units/1/green.json", cwd), BASH_REASON);
      expect((await bash("cstack next --done ticket --run '#1' --plan docs/plans/p.md", cwd)).answer).toBeUndefined();
      expect((await bash("cstack report submit done --run 1", cwd)).answer).toBeUndefined();
    });

    it("denies a mention of the run records in a redirection, a second command, a heredoc or after a quoted program word", async () => {
      const cwd = runRepository();
      for (const c of [
        "cstack next --json > .git/cstack/runs/x/units/1/green.json",
        "cstack next && cat .git/cstack/current-run",
        "cat <<EOF\n.git/cstack\nEOF",
        '"rm" -rf .git/cstack && cstack next',
      ]) {
        refused(await bash(c, cwd), BASH_REASON);
      }
      expect((await bash("cstack next", cwd)).answer).toBeUndefined();
    });

    it("denies cat of a run record and names the Read tool in its reason", async () => {
      const cwd = runRepository();
      const r = await bash("cat .git/cstack/runs/p/units/1/red.log", cwd);
      refused(r, BASH_REASON);
      expect(r.answer?.permissionDecisionReason).toContain("Read tool");
      expect((await bash("cat notes.md", cwd)).answer).toBeUndefined();
    });

    it("finds the folder of the run records in any letter case, under .git/worktrees and as an absolute path, but not in a longer name", async () => {
      const cwd = runRepository();
      for (const c of ["ls .GIT/CSTACK/runs", "cat .git/worktrees/wt/cstack/current-run", "ls .git/cstack.bak", `ls ${join(cwd, ".git", "cstack")}`]) {
        refused(await bash(c, cwd), BASH_REASON);
      }
      expect((await bash("ls .git/cstackx", cwd)).answer).toBeUndefined();
      expect((await bash("ls .git/cstack_old", cwd)).answer).toBeUndefined();
    });

    it("denies the main session, the executor and an agent of unknown role alike, without asking", async () => {
      const cwd = runRepository();
      const file = join(cwd, ".git", "cstack", "runs", "p", "state.json");
      for (const fields of [{}, { agent_type: "resolve-issue:executor", agent_id: "a", permission_mode: "auto" }, { agent_id: "a", permission_mode: "auto" }]) {
        expect((await write(file, cwd, fields)).answer?.permissionDecision).toBe("deny");
      }
    });

    it("quotes the file path of a Write and the word of a shell command, and masks them in the log", async () => {
      const cwd = runRepository();
      const file = join(cwd, ".git", "cstack", "runs", "p", "state.json");
      const w = await write(file, cwd);
      expect(w.answer?.permissionDecisionReason.endsWith(`It matched this part of the command: ${quote(file)}.`)).toBe(true);
      expect(w.log).toContain("[masked]");
      expect(w.log).not.toContain(file);
      const b = await bash("cat ./.git/cstack/current-run | wc", cwd);
      expect(b.answer?.permissionDecisionReason.endsWith(`It matched this part of the command: ${quote("./.git/cstack/current-run")}.`)).toBe(true);
      expect(b.log).toContain("[masked]");
      expect(b.log).not.toContain("current-run");
    });

    it("denies a Write and a shell command that write the trace of the hook", async () => {
      const cwd = runRepository();
      const folder = runFolder(cwd, RUN);
      refused(await write(join(folder, "hook-trace.json"), cwd), WRITE_REASON);
      refused(await bash("touch .git/cstack/runs/p/hook-trace.json", cwd), BASH_REASON);
      expect((await write(join(cwd, "hook-trace.json"), cwd)).answer).toBeUndefined();
    });
  });
  describe("who records a verdict and an answer", () => {
    const MAIN = {};
    const EXECUTOR = { agent_type: "resolve-issue:executor", agent_id: "a", permission_mode: "auto" };
    const IMPLEMENTER = { agent_type: "resolve-issue:implementer", agent_id: "a", permission_mode: "auto" };
    const HELPER = { agent_type: "resolve-issue:cto-review", agent_id: "a", permission_mode: "auto" };
    const UNKNOWN = { agent_id: "a", permission_mode: "auto" };
    const verdictReason = (kind: string) =>
      `This cstack run refuses \`cstack report submit ${kind}\` from the main session, because only the CTO advisor records its own verdict. Launch the CTO advisor as the guide of the phase says. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.`;
    const ANSWER_REASON =
      "This cstack run refuses `cstack report submit answer` from a sub-agent, because only the main session records the answer of the user. Put the question in your final message instead. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.";
    async function submit(command: string, fields: Record<string, unknown>) {
      const { hookPreToolUse } = await load();
      const { RULES } = await import("../src/hook/rules.js");
      const { out, io } = capture();
      const raw = Buffer.from(JSON.stringify({ tool_name: "Bash", tool_input: { command }, ...fields }));
      await hookPreToolUse([], io, { cwd: runRepository(), readInput: async () => raw, rules: RULES });
      return out.stdout === "" ? undefined : (JSON.parse(out.stdout) as ReturnType<typeof answer>).hookSpecificOutput;
    }
    const denies = (a: { permissionDecision: string; permissionDecisionReason: string } | undefined, why: string) => {
      expect(a?.permissionDecision).toBe("deny");
      expect(a?.permissionDecisionReason.startsWith(`${why} It matched this part of the command: `)).toBe(true);
    };

    it("refuses each verdict kind from the main session, with its reason", async () => {
      for (const kind of ["go", "stop", "send-back"]) {
        denies(await submit(`cstack report submit ${kind} --moment before-code --run '#1'`, MAIN), verdictReason(kind));
      }
    });

    it("allows each verdict kind from the CTO advisor, the executor, and an implementer", async () => {
      for (const kind of ["go", "stop", "send-back"]) {
        for (const fields of [HELPER, EXECUTOR, IMPLEMENTER]) expect(await submit(`cstack report submit ${kind}`, fields)).toBeUndefined();
      }
    });

    it("refuses an answer from every sub-agent and allows it from the main session", async () => {
      for (const fields of [EXECUTOR, IMPLEMENTER, HELPER]) denies(await submit("cstack report submit answer --run '#1'", fields), ANSWER_REASON);
      expect(await submit("cstack report submit answer --run '#1'", MAIN)).toBeUndefined();
    });

    it("finds the kind after the options with a value and after cd in a chain", async () => {
      denies(await submit("cd x && cstack report submit --run '#1' --topic t --moment m go", MAIN), verdictReason("go"));
      denies(await submit("cd x && cstack report submit --topic t answer", HELPER), ANSWER_REASON);
      denies(await submit("/usr/bin/cstack report submit stop", MAIN), verdictReason("stop"));
    });

    it("refuses a chain when any command is refused, with the reason of the first such command", async () => {
      denies(await submit("cstack report submit go && cstack report submit stop", MAIN), verdictReason("go"));
      denies(await submit("cstack report submit question && cstack report submit send-back", MAIN), verdictReason("send-back"));
    });

    it("does not guard the other kinds and other commands", async () => {
      for (const fields of [MAIN, HELPER, EXECUTOR]) {
        expect(await submit("cstack report submit question --topic blocked", fields)).toBeUndefined();
        expect(await submit("cstack report submit independent-review", fields)).toBeUndefined();
        expect(await submit("cstack report submit no-new-behaviour", fields)).toBeUndefined();
      }
      expect(await submit("cstack report list go", MAIN)).toBeUndefined();
      expect(await submit('echo "cstack report submit go"', MAIN)).toBeUndefined();
    });

    it("asks for an agent of unknown role, because the rows differ", async () => {
      for (const kind of ["go", "answer"]) {
        expect((await submit(`cstack report submit ${kind}`, UNKNOWN))?.permissionDecision).toBe("ask");
      }
      expect(await submit("cstack report submit question", UNKNOWN)).toBeUndefined();
    });
  });

  describe("the Orca workers", () => {
    const BUILDER = { agent_type: "resolve-issue:builder", agent_id: "b", permission_mode: "auto" };
    const HELPER = { agent_type: "general-purpose", agent_id: "h", permission_mode: "auto" };
    const SUBS = [
      BUILDER,
      { agent_type: "resolve-issue:cto-review", agent_id: "c", permission_mode: "auto" },
      { agent_type: "resolve-issue:pr-reviewer", agent_id: "r", permission_mode: "auto" },
      HELPER,
    ];
    const START = "orca orchestration worker-start --environment local --spec-file f --worktree current --agent codex";
    const REASON = "because a helper of a run is always a sub-agent of the harness, never an Orca worker.";
    async function orcaRun(command: string, fields: Record<string, unknown> = {}, cwd = runRepository()) {
      const { hookPreToolUse } = await load();
      const { RULES } = await import("../src/hook/rules.js");
      const { out, io } = capture();
      const raw = Buffer.from(JSON.stringify({ tool_name: "Bash", tool_input: { command }, ...fields }));
      await hookPreToolUse([], io, { cwd, readInput: async () => raw, rules: RULES });
      return out.stdout === "" ? undefined : (JSON.parse(out.stdout) as ReturnType<typeof answer>).hookSpecificOutput;
    }
    const settings = (cwd: string, text: string) => {
      mkdirSync(join(cwd, ".cstack"), { recursive: true });
      writeFileSync(join(cwd, ".cstack", "settings.json"), text);
    };
    const CODEX = JSON.stringify({ version: 1, review: { agent: "codex", model: "gpt-5" } });

    it("denies the builder that starts a worker, and says that a helper is always a sub-agent", async () => {
      const r = await orcaRun('orca orchestration worker-start --spec "x" --worktree current --agent claude', BUILDER);
      expect(r?.permissionDecision).toBe("deny");
      expect(r?.permissionDecisionReason).toContain(REASON);
      expect(r?.permissionDecisionReason).toContain("Launch a sub-agent with the `Agent` tool instead.");
      expect(r?.permissionDecisionReason).toContain("This cstack run refuses `orca orchestration worker-start`, because");
      expect(r?.permissionDecisionReason.split(" It matched this part")[0]).not.toContain("--spec");
    });

    it("denies each command that starts an agent for the main session, with no review setting", async () => {
      const commands = [
        "orca orchestration worker-start --spec x --agent claude",
        "orca orchestration dispatch --task t --to term",
        "orca orchestration coordinator-start --spec x",
        "orca agent launch --agent codex",
        "orca terminal create --command codex",
        "orca terminal split --command codex",
        "orca claude-teams",
        "orca automations create --prompt p",
        "orca automations run --id a",
        "orca automations watch-pr --pr 1",
        "orca worktree create --name w --agent codex",
        "orca worktree create --name w --prompt=p",
      ];
      for (const c of commands) expect((await orcaRun(c))?.permissionDecision, c).toBe("deny");
    });

    it("finds the program under every spelling and the command words behind options", async () => {
      const commands = [
        "orca-dev agent launch",
        "orca-ide terminal create",
        "/Applications/Orca.app/Contents/Resources/bin/orca agent launch",
        "$ORCA_CLI_COMMAND agent launch",
        "${ORCA_CLI_COMMAND} agent launch",
        "cd x && orca agent launch",
        "ORCA_X=1 orca agent launch",
        "orca --environment local agent launch",
        "orca --environment=local agent launch",
        "orca --json orchestration worker-start --spec x --agent claude",
        "orca agent --json launch",
        "ls | orca terminal split",
      ];
      for (const c of commands) expect((await orcaRun(c))?.permissionDecision, c).toBe("deny");
    });

    it("lets the other orca commands pass, the ones of a worker and of a tracker included", async () => {
      const commands = [
        "orca orchestration ask --from t --question q",
        "orca orchestration send --type escalation --subject s --body b",
        "orca orchestration send --type worker_done --subject s --body b",
        "orca orchestration check",
        "orca orchestration reply --id m --body b",
        "orca orchestration task-update --note n",
        "orca linear issue EXA-1 --json",
        "orca jira issue X-1",
        "orca worktree create --name w",
        "orca worktree list --agent",
        "orca agent send --text hi",
        "orca terminal send --text hi",
        "orca bot create",
        "orca --environment local agent installed",
        "orca agent --json installed",
        "orca",
      ];
      for (const c of commands) expect(await orcaRun(c), c).toBeUndefined();
    });

    it("lets the main session start the independent reviewer that the settings name, and nobody else", async () => {
      const cwd = runRepository();
      settings(cwd, CODEX);
      expect(await orcaRun(START, {}, cwd)).toBeUndefined();
      expect(await orcaRun(START.replace("--agent codex", "--agent=codex"), {}, cwd)).toBeUndefined();
      for (const c of [START.replace("codex", "claude"), START.replace("codex", "gemini"), `${START} --agent claude`, `${START} --agent=claude`, START.replace("--agent codex", "--terminal t")]) {
        expect((await orcaRun(c, {}, cwd))?.permissionDecision, c).toBe("deny");
      }
      expect((await orcaRun(START, {}, runRepository()))?.permissionDecision).toBe("deny");
      const noReview = runRepository();
      settings(noReview, "{\"version\": 1}");
      expect((await orcaRun(START, {}, noReview))?.permissionDecision).toBe("deny");
    });

    it("denies the reviewer form for every sub-agent, and for an agent that the hook cannot tell", async () => {
      const cwd = runRepository();
      settings(cwd, CODEX);
      for (const fields of [...SUBS, { agent_id: "x", permission_mode: "auto" }]) {
        const r = await orcaRun(START, fields, cwd);
        expect(r?.permissionDecision, JSON.stringify(fields)).toBe("deny");
        expect(r?.permissionDecisionReason).toContain(REASON);
      }
    });

    it("asks the main session when the settings cannot be read, and still denies every sub-agent", async () => {
      const cwd = runRepository();
      settings(cwd, "{ not json");
      const r = await orcaRun(START, {}, cwd);
      expect(r?.permissionDecision).toBe("ask");
      expect(r?.permissionDecisionReason).toContain("cannot read `.cstack/settings.json`");
      for (const fields of [...SUBS, { agent_id: "x", permission_mode: "auto" }]) {
        expect((await orcaRun(START, fields, cwd))?.permissionDecision, JSON.stringify(fields)).toBe("deny");
      }
    });

    it("reads no settings for a call that cannot be the reviewer", async () => {
      const cwd = runRepository();
      settings(cwd, "{ not json");
      expect((await orcaRun("orca orchestration worker-start --spec x --agent claude", {}, cwd))?.permissionDecision).toBe("deny");
      expect((await orcaRun("orca agent launch --agent codex", {}, cwd))?.permissionDecision).toBe("deny");
    });

    it("keeps the strictest answer when a call holds several orca commands", async () => {
      const cwd = runRepository();
      settings(cwd, CODEX);
      expect((await orcaRun(`${START} && orca agent launch`, {}, cwd))?.permissionDecision).toBe("deny");
      expect(await orcaRun(`${START} && orca orchestration check`, {}, cwd)).toBeUndefined();
    });
  });

  describe("the launch of a sub-agent", () => {
    async function launched(call: { tool: string; input: Record<string, unknown> }) {
      const { launchedAgent } = await import("../src/hook/launch.js");
      return launchedAgent(call);
    }
    it("reads the subagent_type of an Agent call", async () => {
      expect(await launched({ tool: "Agent", input: { subagent_type: "Explore" } })).toBe("Explore");
    });
    it("gives general-purpose when subagent_type is missing", async () => {
      expect(await launched({ tool: "Agent", input: { prompt: "x" } })).toBe("general-purpose");
    });
    it("returns undefined for another tool", async () => {
      expect(await launched({ tool: "Bash", input: { subagent_type: "Explore" } })).toBeUndefined();
    });
    it("makes the hook ask when a rule reads a subagent_type that is a number", async () => {
      const { launchedAgent } = await import("../src/hook/launch.js");
      const rule = { name: "l", check: (call: never) => (launchedAgent(call), { decision: "allow" }) };
      const { hookPreToolUse } = await load();
      const { out, io } = capture();
      const raw = Buffer.from(JSON.stringify({ tool_name: "Agent", tool_input: { subagent_type: 3 } }));
      await hookPreToolUse([], io, { cwd: runRepository(), readInput: async () => raw, rules: [rule] as never });
      expect(JSON.parse(out.stdout).hookSpecificOutput.permissionDecision).toBe("ask");
    });
    it("lets the builder and its helpers launch any sub-agent with no refusal, no question and no log line", async () => {
      const { hookPreToolUse } = await load();
      const { RULES } = await import("../src/hook/rules.js");
      const callers = [
        { agent_type: "resolve-issue:builder", agent_id: "b", permission_mode: "auto" },
        { agent_type: "general-purpose", agent_id: "h", permission_mode: "auto" },
      ];
      for (const caller of callers) {
        for (const subagent_type of ["general-purpose", "Explore", "resolve-issue:cto-review", "nobody-knows-this"]) {
          const { out, io } = capture();
          const cwd = runRepository();
          const raw = Buffer.from(JSON.stringify({ tool_name: "Agent", tool_input: { subagent_type, prompt: "p" }, ...caller }));
          const code = await hookPreToolUse([], io, { cwd, readInput: async () => raw, rules: RULES });
          expect(code).toBe(0);
          expect(out).toEqual({ stdout: "", stderr: "" });
          expect(existsSync(join(runFolder(cwd, RUN), "hook-log.jsonl"))).toBe(false);
        }
      }
    });
  });

  describe("the install rule", () => {
    const TAIL = "If you cannot go on without it, stop and report the refusal, and do not try another form of the command.";
    const why = (what: string, safe: string, example: string) =>
      `This cstack run refuses \`${what}\`, because it can add, remove or update a dependency, or rewrite a lock file. A new dependency, or a change of the lock file, needs the approval of the user, so it is a stop on the topic \`security\`. ${safe} After the user approves it, the user runs the install themselves, for example with \`! ${example}\` in Claude Code. ${TAIL}`;
    const NPM = "To install what the lock file lists, use `npm ci` instead.";
    const YARN = "To install what the lock file lists, use `yarn install --frozen-lockfile`, or `yarn install --immutable` on Yarn 2 and later, instead.";
    const PNPM = "To install what the lock file lists, use `pnpm install --frozen-lockfile` instead.";
    const PIP = "To install what a requirements file lists, use `pip install -r <file>` instead.";
    const UV = "To install what the lock file lists, use `uv sync --locked` instead.";
    const POETRY = "To install what the lock file lists, use `poetry install` instead.";
    const CARGO = "To download what the lock file lists, use `cargo fetch` instead.";
    const GO = "To download what `go.sum` lists, use `go mod download` instead.";
    const MESSAGES = {
      npm: (what: string) => why(what, NPM, "npm install <name>"),
      yarn: (what: string) => why(what, YARN, "yarn add <name>"),
      pnpm: (what: string) => why(what, PNPM, "pnpm add <name>"),
      pip: (what: string) => why(what, PIP, "pip install <name>"),
      uv: (what: string) => why(what, UV, "uv add <name>"),
      poetry: (what: string) => why(what, POETRY, "poetry add <name>"),
      cargo: (what: string) => why(what, CARGO, "cargo add <name>"),
      go: (what: string) => why(what, GO, "go get <name>"),
    };
    const MAIN = { permission_mode: "auto" };

    async function run(command: string, cwd: string, fields: Record<string, unknown> = MAIN) {
      const { hookPreToolUse } = await load();
      const { RULES } = await import("../src/hook/rules.js");
      const { out, io } = capture();
      const raw = Buffer.from(JSON.stringify({ tool_name: "Bash", tool_input: { command }, ...fields }));
      await hookPreToolUse([], io, { cwd, readInput: async () => raw, rules: RULES });
      return out.stdout === "" ? undefined : (JSON.parse(out.stdout) as ReturnType<typeof answer>).hookSpecificOutput;
    }
    async function deniedWith(command: string, cwd: string, reason: string) {
      const a = await run(command, cwd);
      expect(a?.permissionDecision, command).toBe("deny");
      expect(a?.permissionDecisionReason.startsWith(`${reason} It matched this part of the command: `), command).toBe(true);
    }

    it("denies npm install of the main session with the stop, npm ci and the user's install", async () => {
      const a = await run("npm install left-pad", runRepository());
      expect(a?.permissionDecision).toBe("deny");
      expect(a?.permissionDecisionReason).toContain("npm ci");
      expect(a?.permissionDecisionReason).toContain("a stop on the topic `security`");
      expect(a?.permissionDecisionReason).toContain("`! npm install <name>`");
    });

    it("denies each refused form of npm with its message", async () => {
      const cwd = runRepository();
      for (const [command, what] of [
        ["npm install", "npm install"], ["npm i x", "npm i"], ["npm in x", "npm in"], ["npm add x", "npm add"], ["npm isntall x", "npm isntall"],
        ["npm install-test", "npm install-test"], ["npm it", "npm it"], ["npm uninstall x", "npm uninstall"], ["npm rm x", "npm rm"],
        ["npm un x", "npm un"], ["npm remove x", "npm remove"], ["npm unlink x", "npm unlink"], ["npm update", "npm update"],
        ["npm up", "npm up"], ["npm upgrade", "npm upgrade"], ["npm dedupe", "npm dedupe"], ["npm prune", "npm prune"], ["npm link x", "npm link"],
        ["npm audit fix", "npm audit fix"], ["npm audit --force fix", "npm audit fix"],
      ] as const) await deniedWith(command, cwd, MESSAGES.npm(what));
    });

    it("allows the forms of npm that install nothing new", async () => {
      const cwd = runRepository();
      for (const c of ["npm ci", "npm clean-install", "npm install-ci-test", "npm run install-deps", "npm test", "npm exec x", "npm audit", "npm audit --json", "npm run build"]) {
        expect(await run(c, cwd), c).toBeUndefined();
      }
    });

    it("denies each refused form of yarn, pnpm and poetry with its message", async () => {
      const cwd = runRepository();
      for (const [command, reason] of [
        ["yarn add x", MESSAGES.yarn("yarn add")], ["yarn remove x", MESSAGES.yarn("yarn remove")], ["yarn up", MESSAGES.yarn("yarn up")],
        ["yarn upgrade", MESSAGES.yarn("yarn upgrade")], ["yarn upgrade-interactive", MESSAGES.yarn("yarn upgrade-interactive")],
        ["yarn dedupe", MESSAGES.yarn("yarn dedupe")], ["yarn install", MESSAGES.yarn("yarn install")], ["yarn", MESSAGES.yarn("yarn")],
        ["yarn --cwd app add x", MESSAGES.yarn("yarn add")], ["yarn workspace app add x", MESSAGES.yarn("yarn add")],
        ["pnpm add x", MESSAGES.pnpm("pnpm add")], ["pnpm remove x", MESSAGES.pnpm("pnpm remove")], ["pnpm rm x", MESSAGES.pnpm("pnpm rm")],
        ["pnpm uninstall x", MESSAGES.pnpm("pnpm uninstall")], ["pnpm un x", MESSAGES.pnpm("pnpm un")], ["pnpm update", MESSAGES.pnpm("pnpm update")],
        ["pnpm up", MESSAGES.pnpm("pnpm up")], ["pnpm upgrade", MESSAGES.pnpm("pnpm upgrade")], ["pnpm dedupe", MESSAGES.pnpm("pnpm dedupe")],
        ["pnpm link x", MESSAGES.pnpm("pnpm link")], ["pnpm install", MESSAGES.pnpm("pnpm install")], ["pnpm i", MESSAGES.pnpm("pnpm i")],
        ["pnpm -C app add x", MESSAGES.pnpm("pnpm add")],
        ["poetry add x", MESSAGES.poetry("poetry add")], ["poetry remove x", MESSAGES.poetry("poetry remove")],
        ["poetry update", MESSAGES.poetry("poetry update")], ["poetry lock", MESSAGES.poetry("poetry lock")],
        ["poetry --directory app add x", MESSAGES.poetry("poetry add")],
      ] as const) await deniedWith(command, cwd, reason);
    });

    it("allows the frozen forms of yarn and pnpm, and poetry install", async () => {
      const cwd = runRepository();
      for (const c of [
        "yarn install --frozen-lockfile", "yarn install --immutable", "yarn --frozen-lockfile", "yarn test", "yarn run x", "yarn workspace app test",
        "pnpm install --frozen-lockfile", "pnpm i --frozen-lockfile", "pnpm run x", "pnpm test", "poetry install", "poetry run pytest",
      ]) expect(await run(c, cwd), c).toBeUndefined();
    });

    it("denies each refused form of pip with its message", async () => {
      const cwd = runRepository();
      for (const [command, what] of [
        ["pip install x", "pip install"], ["pip3 install x", "pip install"], ["pip install -r r.txt x", "pip install"],
        ["pip install -e git+https://host/x", "pip install"], ["pip install --editable=git+https://host/x", "pip install"],
        ["pip install -egit+https://host/x", "pip install"], ["pip install x==1.0", "pip install"], ["pip uninstall x", "pip uninstall"],
        ["pip --python py install x", "pip install"], ["python -m pip install x", "pip install"], ["python3 -m pip install x", "pip install"],
        ["python3 -W ignore -m pip install x", "pip install"], ["python -m pip uninstall x", "pip uninstall"],
        ["uv pip install x", "pip install"], ["uv pip uninstall x", "pip uninstall"], ["uv --directory app pip install x", "pip install"],
      ] as const) await deniedWith(command, cwd, MESSAGES.pip(what));
    });

    it("allows the forms of pip that install a local path or a requirements file", async () => {
      const cwd = runRepository();
      for (const c of [
        "pip install -r requirements.txt", "pip install -e .", "pip install ./pkg", 'pip install ".[dev]"', "pip install --editable=.", "pip install -e.",
        "pip install -r r.txt -c c.txt", "pip list", "python -m pytest", "python3 -c 'import pip'", "python script.py install x", "python3 -m venv .venv",
        "uv pip install -r r.txt", "uv pip list",
      ]) expect(await run(c, cwd), c).toBeUndefined();
    });

    it("denies each refused form of uv, cargo and go with its message", async () => {
      const cwd = runRepository();
      for (const [command, reason] of [
        ["uv add x", MESSAGES.uv("uv add")], ["uv remove x", MESSAGES.uv("uv remove")], ["uv lock", MESSAGES.uv("uv lock")],
        ["uv sync", MESSAGES.uv("uv sync")], ["uv --directory app sync", MESSAGES.uv("uv sync")],
        ["cargo add x", MESSAGES.cargo("cargo add")], ["cargo remove x", MESSAGES.cargo("cargo remove")], ["cargo rm x", MESSAGES.cargo("cargo rm")],
        ["cargo update", MESSAGES.cargo("cargo update")], ["cargo install x", MESSAGES.cargo("cargo install")],
        ["cargo generate-lockfile", MESSAGES.cargo("cargo generate-lockfile")], ["cargo +nightly add x", MESSAGES.cargo("cargo add")],
        ["go get x", MESSAGES.go("go get")], ["go install x@latest", MESSAGES.go("go install")], ["go mod tidy", MESSAGES.go("go mod tidy")],
        ["go -C mod get x", MESSAGES.go("go get")], ["go mod -x tidy", MESSAGES.go("go mod tidy")],
      ] as const) await deniedWith(command, cwd, reason);
    });

    it("allows the forms of uv, cargo and go that change no lock file", async () => {
      const cwd = runRepository();
      for (const c of [
        "uv sync --locked", "uv sync --frozen", "uv lock --check", "uv lock --locked", "uv run pytest",
        "cargo build", "cargo test", "cargo fetch", "cargo +nightly build", "go mod download", "go build ./...", "go test ./...", "go mod verify",
      ]) expect(await run(c, cwd), c).toBeUndefined();
    });

    it("denies the forms with an option value or a path", async () => {
      const cwd = runRepository();
      await deniedWith("npm --prefix cstack install x", cwd, MESSAGES.npm("npm install"));
      await deniedWith("npm -C cstack i x", cwd, MESSAGES.npm("npm i"));
      await deniedWith("npm --prefix=cstack install x", cwd, MESSAGES.npm("npm install"));
      await deniedWith("pnpm -C app add x", cwd, MESSAGES.pnpm("pnpm add"));
      await deniedWith("go -C mod get x", cwd, MESSAGES.go("go get"));
      await deniedWith("python3 -m pip install x", cwd, MESSAGES.pip("pip install"));
      await deniedWith("/usr/local/bin/npm install x", cwd, MESSAGES.npm("npm install"));
    });

    it("quotes the program as typed, without its path", async () => {
      const a = await run("/usr/local/bin/npm install left-pad", runRepository());
      expect(a?.permissionDecisionReason.endsWith(` It matched this part of the command: ${quote("npm install left-pad")}.`)).toBe(true);
    });

    it("prints nothing for text that only names an install", async () => {
      const cwd = runRepository();
      for (const c of ['echo "npm install x"', "git commit -m 'npm install x'", "grep -r 'pip install' docs", "ls node_modules", "cat package-lock.json"]) {
        expect(await run(c, cwd), c).toBeUndefined();
      }
      const { hookPreToolUse } = await load();
      const { RULES } = await import("../src/hook/rules.js");
      const { out, io } = capture();
      const edit = Buffer.from(JSON.stringify({ tool_name: "Write", tool_input: { command: "npm install x" } }));
      await hookPreToolUse([], io, { cwd: runRepository(), readInput: async () => edit, rules: RULES });
      expect(out.stdout).toBe("");
    });

    it("prints nothing outside a run", async () => {
      const { hookPreToolUse } = await load();
      const { RULES } = await import("../src/hook/rules.js");
      const { out, io } = capture();
      const raw = Buffer.from(JSON.stringify({ tool_name: "Bash", tool_input: { command: "npm install x" } }));
      await hookPreToolUse([], io, { cwd: repository(), readInput: async () => raw, rules: RULES });
      expect(out.stdout).toBe("");
    });

    it("denies a chained install from every caller in the mode auto, never asking", async () => {
      const cwd = runRepository();
      const callers = [
        {},
        { agent_type: "resolve-issue:builder", agent_id: "a" },
        { agent_type: "resolve-issue:cto-review", agent_id: "a" },
        { agent_type: "resolve-issue:pr-reviewer", agent_id: "a" },
        { agent_type: "general-purpose", agent_id: "a" },
      ];
      for (const [command, reason] of [
        ["cd cstack && npm install x", MESSAGES.npm("npm install")],
        ["true; pnpm add x", MESSAGES.pnpm("pnpm add")],
        ["(cd a && yarn add x)", MESSAGES.yarn("yarn add")],
        ["FOO=1 npm i x", MESSAGES.npm("npm i")],
        ["env FOO=1 npm install x", MESSAGES.npm("npm install")],
        ["/usr/local/bin/npm install x", MESSAGES.npm("npm install")],
      ] as const) {
        for (const caller of callers) {
          const a = await run(command, cwd, { ...caller, permission_mode: "auto" });
          expect(a?.permissionDecision, `${command} ${JSON.stringify(caller)}`).toBe("deny");
          expect(a?.permissionDecisionReason.startsWith(reason)).toBe(true);
        }
      }
    });
  });

  describe("who launches the review and saves the page", () => {
    const MAIN = {};
    const BUILDER = { agent_type: "resolve-issue:builder", agent_id: "b", permission_mode: "auto" };
    const CTO = { agent_type: "resolve-issue:cto-review", agent_id: "c", permission_mode: "auto" };
    const REVIEWER = { agent_type: "resolve-issue:pr-reviewer", agent_id: "r", permission_mode: "auto" };
    const HELPER = { agent_type: "general-purpose", agent_id: "h", permission_mode: "auto" };
    const COMMON = "If you cannot go on without it, stop and report the refusal, and do not try another form of the command.";
    // One repository for the whole section: a case makes up to 21 calls, and a new git repository for each one can pass
    // the five-second timeout of vitest on a busy machine. No case here reads the log or the trace.
    let cwd: string | undefined;
    async function call(tool: string, input: Record<string, unknown>, fields: Record<string, unknown>) {
      const { hookPreToolUse } = await load();
      const { RULES } = await import("../src/hook/rules.js");
      const { out, io } = capture();
      const raw = Buffer.from(JSON.stringify({ tool_name: tool, tool_input: input, ...fields }));
      cwd ??= runRepository();
      await hookPreToolUse([], io, { cwd, readInput: async () => raw, rules: RULES });
      return out.stdout === "" ? undefined : (JSON.parse(out.stdout) as ReturnType<typeof answer>).hookSpecificOutput;
    }
    const launch = (subagent_type: string, fields: Record<string, unknown>) => call("Agent", { subagent_type, prompt: "review" }, fields);
    const shell = (command: string, fields: Record<string, unknown>) => call("Bash", { command }, fields);
    const QUOTED = "It matched this part of the command";

    it("refuses the independent review from the builder, with a reason that holds no quote", async () => {
      const a = await launch("resolve-issue:pr-reviewer", BUILDER);
      expect(a?.permissionDecision).toBe("deny");
      expect(a?.permissionDecisionReason).toContain("only the main session launches the independent review");
      expect(a?.permissionDecisionReason).toContain(COMMON);
      expect(a?.permissionDecisionReason).not.toContain(QUOTED);
    });

    it("lets the main session launch the independent review", async () => {
      expect(await launch("resolve-issue:pr-reviewer", MAIN)).toBeUndefined();
    });

    it("refuses the independent review in every form from every sub-agent, and never asks", async () => {
      const forms: [string, Record<string, unknown>][] = [
        ["Agent", { subagent_type: "resolve-issue:pr-reviewer" }],
        ["Agent", { subagent_type: " Resolve-Issue:PR-Reviewer " }],
        ["Bash", { command: 'claude -p --agent resolve-issue:pr-reviewer "review"' }],
        ["Bash", { command: "claude --agent=resolve-issue:pr-reviewer" }],
        ["Bash", { command: "cd x && /usr/local/bin/claude --agent ' Resolve-Issue:PR-Reviewer '" }],
      ];
      for (const fields of [BUILDER, HELPER, CTO, REVIEWER]) {
        for (const [tool, input] of forms) {
          const a = await call(tool, input, fields);
          expect(a?.permissionDecision).toBe("deny");
          expect(a?.permissionDecisionReason).toContain("only the main session launches the independent review");
          expect(a?.permissionDecisionReason.includes(QUOTED)).toBe(tool === "Bash");
        }
      }
      expect(await shell("claude --agent resolve-issue:pr-reviewer", MAIN)).toBeUndefined();
    });

    it("quotes the claude command of a refused Bash call", async () => {
      const a = await shell("claude -p --agent resolve-issue:pr-reviewer review", BUILDER);
      expect(a?.permissionDecisionReason.endsWith(`${QUOTED}: ${quote("claude -p --agent resolve-issue:pr-reviewer review")}.`)).toBe(true);
    });

    it("lets the builder launch another agent type, a review of its own included", async () => {
      for (const type of ["general-purpose", "Explore"]) expect(await launch(type, BUILDER)).toBeUndefined();
      expect(await shell("claude -p --agent Explore 'review this risky change'", BUILDER)).toBeUndefined();
      expect(await shell("claude --agent resolve-issue:pr-reviewer-x", BUILDER)).toBeUndefined();
      expect(await shell("echo claude --agent resolve-issue:pr-reviewer", BUILDER)).toBeUndefined();
    });

    it("lets the main session and the builder save the page, and refuses the others with a quote", async () => {
      const save = "cstack page save /tmp/x/page.md --run '#12'";
      for (const fields of [MAIN, BUILDER]) expect(await shell(save, fields)).toBeUndefined();
      for (const fields of [CTO, REVIEWER, HELPER]) {
        const a = await shell(save, fields);
        expect(a?.permissionDecision).toBe("deny");
        expect(a?.permissionDecisionReason).toContain("only the main session and the builder save the page");
        expect(a?.permissionDecisionReason).toContain("final report");
        expect(a?.permissionDecisionReason).toContain(COMMON);
        expect(a?.permissionDecisionReason).toContain(QUOTED);
      }
    });

    it("refuses a page save after cd, with a path to cstack, for the CTO advisor", async () => {
      const a = await shell("cd x && /usr/local/bin/cstack page save f", CTO);
      expect(a?.permissionDecision).toBe("deny");
      expect(await shell("cstack page list", CTO)).toBeUndefined();
      expect(await shell("cstack report submit independent-review", CTO)).toBeUndefined();
    });
  });
});
