import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HANDLERS, dispatchSubcommand, run } from "../src/cli.js";
import { COMMANDS, type CommandEntry, commandWords } from "../src/manifest.js";
import type { Io } from "../src/io.js";

function collect() {
  const out = { stdout: "", stderr: "" };
  const io: Io = {
    stdout: (text) => {
      out.stdout += text;
    },
    stderr: (text) => {
      out.stderr += text;
    },
  };
  return { out, io };
}

const pkg = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
) as { version: string };

describe("run", () => {
  it("prints the version of package.json with --version", async () => {
    const { out, io } = collect();
    const code = await run(["--version"], io);
    expect(out.stdout).toBe(`${pkg.version}\n`);
    expect(out.stderr).toBe("");
    expect(code).toBe(0);
  });

  it("prints the usage and returns 2 with no argument", async () => {
    const { out, io } = collect();
    const code = await run([], io);
    expect(out.stderr.startsWith("Usage: cstack")).toBe(true);
    expect(out.stdout).toBe("");
    expect(code).toBe(2);
  });

  it("names an unknown command, prints the usage and returns 2", async () => {
    const { out, io } = collect();
    const code = await run(["nope"], io);
    const [first, ...rest] = out.stderr.split("\n");
    expect(first).toContain("nope");
    expect(rest.join("\n")).toContain("Usage: cstack");
    expect(out.stdout).toBe("");
    expect(code).toBe(2);
  });

  it("answers cstack wave as an unknown command", async () => {
    const { out, io } = collect();
    const code = await run(["wave", "--cstack-unknown-flag"], io);
    const [first, ...rest] = out.stderr.split("\n");
    expect(first).toBe('cstack: unknown command "wave"');
    expect(rest.join("\n")).toContain("Usage: cstack");
    expect(out.stderr).not.toContain("cstack wave");
    expect(out.stdout).toBe("");
    expect(code).toBe(2);
  });

  it("answers cstack audit as an unknown command", async () => {
    const { out, io } = collect();
    const code = await run(["audit", "docs/plans/x.md"], io);
    const [first, ...rest] = out.stderr.split("\n");
    expect(first).toBe('cstack: unknown command "audit"');
    expect(rest.join("\n")).toContain("Usage: cstack");
    expect(out.stderr).not.toContain("cstack audit");
    expect(out.stdout).toBe("");
    expect(code).toBe(2);
  });

  it("answers cstack helper start as an unknown command", async () => {
    const { out, io } = collect();
    const code = await run(["helper", "start", "--cstack-unknown-flag"], io);
    const [first, ...rest] = out.stderr.split("\n");
    expect(first).toBe('cstack: unknown command "helper"');
    expect(rest.join("\n")).toContain("Usage: cstack");
    expect(out.stderr).not.toContain("cstack helper");
    expect(out.stdout).toBe("");
    expect(code).toBe(2);
  });

  it("answers cstack helper wait as an unknown command", async () => {
    const { out, io } = collect();
    const code = await run(["helper", "wait", "--cstack-unknown-flag"], io);
    const [first, ...rest] = out.stderr.split("\n");
    expect(first).toBe('cstack: unknown command "helper"');
    expect(rest.join("\n")).toContain("Usage: cstack");
    expect(out.stderr).not.toContain("cstack helper");
    expect(out.stdout).toBe("");
    expect(code).toBe(2);
  });

  it("answers cstack helper done as an unknown command", async () => {
    const { out, io } = collect();
    const code = await run(["helper", "done", "--cstack-unknown-flag"], io);
    const [first, ...rest] = out.stderr.split("\n");
    expect(first).toBe('cstack: unknown command "helper"');
    expect(rest.join("\n")).toContain("Usage: cstack");
    expect(out.stderr).not.toContain("cstack helper");
    expect(out.stdout).toBe("");
    expect(code).toBe(2);
  });

  it("names an unknown option, prints the usage and returns 2", async () => {
    const { out, io } = collect();
    const code = await run(["--nope"], io);
    const [first, ...rest] = out.stderr.split("\n");
    expect(first).toContain("--nope");
    expect(rest.join("\n")).toContain("Usage: cstack");
    expect(out.stdout).toBe("");
    expect(code).toBe(2);
  });

  it("answers cstack report check with the usage of the report group", async () => {
    const { out, io } = collect();
    const code = await run(["report", "check", "--cstack-unknown-flag"], io);
    expect(code).toBe(2);
    expect(out.stdout).toBe("");
    expect(out.stderr).toBe("cstack: usage: cstack report <submit>\n");
  });

  it("lets a crash inside a command reach the caller instead of printing the usage", async () => {
    const io: Io = {
      stdout: () => {
        throw new Error("boom");
      },
      stderr: () => {},
    };
    await expect(run(["--version"], io)).rejects.toThrow("boom");
  });

  it("refuses an argument after doctor, prints the usage and returns 2", async () => {
    const { out, io } = collect();
    const code = await run(["doctor", "--nope"], io);
    expect(out.stderr).toContain("Usage: cstack");
    expect(out.stdout).toBe("");
    expect(code).toBe(2);
  });

  it("installs cstack-example into the home folder with skills install", async () => {
    const home = mkdtempSync(join(tmpdir(), "cstack-cli-home-"));
    const oldHome = process.env.HOME;
    process.env.HOME = home;
    try {
      expect(homedir()).toBe(home);
      const { io } = collect();
      expect(await run(["skills", "install"], io)).toBe(0);
      expect(existsSync(join(home, ".claude", "skills", "cstack-example", ".cstack-managed"))).toBe(true);
    } finally {
      process.env.HOME = oldHome;
      rmSync(home, { recursive: true, force: true });
    }
  });

  it("returns 2 and prints the usage for skills without a valid subcommand", async () => {
    for (const args of [["skills"], ["skills", "nope"]]) {
      const { out, io } = collect();
      expect(await run(args, io)).toBe(2);
      expect(out.stderr).toContain("Usage: cstack skills install");
    }
  });
  it("answers that a command of the list is not built yet, with exit code 1", async () => {
    // Its own list, so the case keeps testing the message once every real command is built.
    const commands: CommandEntry[] = [
      {
        usage: "cstack frobnicate",
        summary: "A command that no ticket builds.",
        flags: [],
        exitCodes: { 0: "The command did its job." },
        file: "frobnicate.ts",
        ticket: 999,
        built: false,
      },
    ];
    const { out, io } = collect();
    const code = await run(["frobnicate"], io, commands);
    expect(out.stderr).toContain("not built in this version yet");
    expect(out.stdout).toBe("");
    expect(code).toBe(1);
  });

  it("refuses every unbuilt command and every unbuilt flag with exit code 1 and its tickets", async () => {
    const tickets = (t: number | number[]) => [t].flat().map((n) => `#${n}`);
    for (const entry of COMMANDS.filter((e) => !e.built)) {
      const { out, io } = collect();
      expect(await run(commandWords(entry), io), entry.usage).toBe(1);
      for (const t of tickets(entry.ticket)) expect(out.stderr, entry.usage).toContain(t);
    }
    for (const entry of COMMANDS.filter((e) => e.notBuiltFlags !== undefined))
      for (const [flag, ticket] of Object.entries(entry.notBuiltFlags ?? {})) {
        const { out, io } = collect();
        expect(await run([...commandWords(entry), flag], io), flag).toBe(1);
        // An unbuilt command is refused as a whole, with its own ticket, before its flags are read.
        for (const t of tickets(entry.built ? ticket : entry.ticket)) expect(out.stderr, flag).toContain(t);
      }
  });

  it("refuses a first word whose commands are all unbuilt and names all their tickets", async () => {
    // Its own list, because every real first word has at least one built command.
    const entry = (usage: string, ticket: number): CommandEntry => ({
      usage,
      summary: "A command that no ticket builds.",
      flags: [],
      exitCodes: { 0: "The command did its job." },
      file: "frob.ts",
      ticket,
      built: false,
    });
    const commands = [entry("cstack frob one", 998), entry("cstack frob two", 999)];
    for (const args of [["frob"], ["frob", "nope"]]) {
      const { out, io } = collect();
      expect(await run(args, io, commands), args.join(" ")).toBe(1);
      expect(out.stderr, args.join(" ")).toContain("Tickets #998 and #999 build it.");
    }
  });

  it("sends cstack tracker and an unknown tracker word to the tracker usage, not to a refusal", async () => {
    // The usage names the built tracker words of the manifest, so it follows each command that gets built.
    const words = COMMANDS.filter((e) => e.built && commandWords(e)[0] === "tracker").map((e) => commandWords(e)[1]);
    for (const args of [["tracker"], ["tracker", "nope"]]) {
      const { out, io } = collect();
      expect(await run(args, io), args.join(" ")).toBe(2);
      expect(out.stderr).toContain(`usage: cstack tracker <${words.join("|")}>`);
    }
  });

  it("uses the singular and the plural correctly when it names tickets", async () => {
    // Its own list, so the case does not depend on which real commands are still unbuilt.
    const entry = (word: string, ticket: number | number[]): CommandEntry => ({
      usage: `cstack ${word}`,
      summary: "A command that no ticket builds.",
      flags: [],
      exitCodes: { 0: "The command did its job." },
      file: `${word}.ts`,
      ticket,
      built: false,
    });
    const commands = [entry("frobnicate", 998), entry("twiddle", [999, 998])];
    const one = collect();
    await run(["frobnicate"], one.io, commands);
    expect(one.out.stderr).toContain("Ticket #998 builds it.");
    const two = collect();
    await run(["twiddle"], two.io, commands);
    expect(two.out.stderr).toContain("Tickets #998 and #999 build it.");
  });

  it("names the ticket of the command for the flags of unbuilt commands", async () => {
    // Its own list, so the case does not depend on which real flags are still unbuilt.
    const commands: CommandEntry[] = [
      {
        usage: "cstack frobnicate [--later]",
        summary: "A command that no ticket builds.",
        flags: ["--later"],
        exitCodes: { 0: "The command did its job." },
        file: "frobnicate.ts",
        ticket: 998,
        built: true,
        notBuiltFlags: { "--later": 999 },
      },
    ];
    const { out, io } = collect();
    expect(await run(["frobnicate", "--later"], io, commands)).toBe(1);
    expect(out.stderr).toContain("#999");
  });

  it("runs cstack next and lists the phase names for an unknown phase", async () => {
    const { out, io } = collect();
    expect(await run(["next", "--phase", "deploy"], io)).toBe(2);
    expect(out.stderr).toContain("understand, check, build, deliver");
  });

  it("prints the usage line of every built entry and of no other entry", async () => {
    const { out, io } = collect();
    await run([], io);
    for (const entry of COMMANDS) {
      expect(out.stderr.includes(entry.usage)).toBe(entry.built);
    }
  });

  it("has a handler for every built entry and an entry for every handler", () => {
    const builtWords = new Set(COMMANDS.filter((e) => e.built).map((e) => commandWords(e)[0]));
    expect([...builtWords].sort()).toEqual(Object.keys(HANDLERS).sort());
  });

  it("prints the usage line of the list when a built command gets an unknown flag", async () => {
    for (const entry of COMMANDS.filter((e) => e.built)) {
      const { out, io } = collect();
      const code = await run([...commandWords(entry), "--cstack-unknown-flag"], io);
      expect(code, entry.usage).toBe(2);
      expect(out.stderr, entry.usage).toContain(entry.usage);
    }
  });
});

describe("the report group", () => {
  it("returns 2 and lists the second words of the group when the second word is missing or unknown", async () => {
    for (const [args, words] of [
      [["report", "nope"], "submit"],
    ] as const) {
      const { out, io } = collect();
      expect(await run([...args], io)).toBe(2);
      expect(out.stderr).toContain(words);
    }
  });
});

describe("dispatchSubcommand", () => {
  it("sends the arguments after the second word to its handler and returns its exit code", async () => {
    const { out, io } = collect();
    let received: string[] = [];
    const fake = async (args: string[]) => {
      received = args;
      return 7;
    };
    const code = await dispatchSubcommand("report", ["submit", "--json"], io, { submit: fake });
    expect(received).toEqual(["--json"]);
    expect(code).toBe(7);
    expect(out.stderr).toBe("");
  });

  it("prints a usage line and returns 2 when the second word is missing or unknown", async () => {
    for (const args of [[], ["nope"]]) {
      const { out, io } = collect();
      const code = await dispatchSubcommand("report", args, io, { submit: async () => 0 });
      expect(code).toBe(2);
      expect(out.stderr).toContain("report");
      expect(out.stderr).toContain("submit");
      expect(out.stdout).toBe("");
    }
  });
});

describe("the removed unit commands", () => {
  it("answers cstack unit red and the four other unit commands as an unknown command, and cstack plan status and cstack plan section as an unknown command", async () => {
    for (const word of ["red", "green", "break", "commit", "order"]) {
      const { out, io } = collect();
      expect(await run(["unit", word, "1"], io), word).toBe(2);
      expect(out.stderr, word).toContain('unknown command "unit"');
    }
    for (const word of ["status", "section"]) {
      const { out, io } = collect();
      expect(await run(["plan", word, "--cstack-unknown-flag"], io), word).toBe(2);
      expect(out.stderr, word).toContain('unknown command "plan"');
    }
  });
});

describe("the removed audit", () => {
  const source = new URL("../src/", import.meta.url).pathname;
  const tests = new URL("./", import.meta.url).pathname;

  it("leaves no audit folder and no guide-steps file", () => {
    expect(existsSync(join(source, "audit"))).toBe(false);
    expect(existsSync(join(source, "guide-steps.ts"))).toBe(false);
  });

  it("leaves no .ts file that imports from either of them", () => {
    // The pattern is built from pieces, so that this file does not match it.
    const pattern = new RegExp(`from "[^"]*(${"/audit"}/|${"guide-steps"}\\.js)`);
    const found = [source, tests]
      .flatMap((folder) => readdirSync(folder, { recursive: true, withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
      .map((entry) => join(entry.parentPath, entry.name))
      .filter((file) => pattern.test(readFileSync(file, "utf8")));
    expect(found).toEqual([]);
  });
});
