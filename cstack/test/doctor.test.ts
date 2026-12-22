import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { doctor } from "../src/commands/doctor.js";
import {
  nodeIsTooOld,
  type DoctorInput,
} from "../src/doctor/requirements.js";
import type { RunResult } from "../src/orca/run.js";
import type { Io } from "../src/io.js";

const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/doctor/${name}.txt`, import.meta.url), "utf8");

const ok = (name: string): RunResult => ({ kind: "ok", stdout: fixture(name) });

const answers: Record<string, RunResult> = {
  "sw_vers -productVersion": ok("sw_vers"),
  "xcode-select -p": ok("xcode-select"),
  "git --version": ok("git"),
  "gh --version": ok("gh"),
  "glab --version": ok("glab"),
  "claude --version": ok("claude"),
  "orca --version": { kind: "missing" },
};

function setup(
  overrides: Record<string, RunResult> = {},
  input: Partial<DoctorInput> = {},
) {
  const calls: string[] = [];
  const table = { ...answers, ...overrides };
  const out = { stdout: "", stderr: "" };
  const io: Io = {
    stdout: (t) => {
      out.stdout += t;
    },
    stderr: (t) => {
      out.stderr += t;
    },
  };
  const full: DoctorInput = {
    run: async (command, args) => {
      const key = [command, ...args].join(" ");
      calls.push(key);
      return table[key] ?? { kind: "missing" };
    },
    timeoutMs: 5000,
    nodeVersion: "18.2.0",
    enginesNode: ">=18",
    findOnPath: () => "/opt/homebrew/bin/git",
    platform: "darwin",
    env: {},
    kernelRelease: "27.0.0",
    ...input,
  };
  return { calls, out, io, full };
}

// A Linux machine has no sw_vers and no xcode-select, and its git is /usr/bin/git.
function setupLinux(
  overrides: Record<string, RunResult> = {},
  input: Partial<DoctorInput> = {},
) {
  return setup(
    {
      "sw_vers -productVersion": { kind: "missing" },
      "xcode-select -p": { kind: "missing" },
      ...overrides,
    },
    {
      platform: "linux",
      kernelRelease: "6.8.0-45-generic",
      findOnPath: () => "/usr/bin/git",
      ...input,
    },
  );
}

const firstLine = (stdout: string) => stdout.split("\n")[0];

describe("doctor", () => {
  it("prints one line per item and returns 0 when every item is present", async () => {
    const { out, io, full } = setup();
    const code = await doctor(io, full);
    const lines = out.stdout.trimEnd().split("\n");
    expect(lines).toEqual([
      "Operating system: macOS 27.0.1",
      "Node: 18.2.0",
      "git: 2.55.0",
      "Forge client: gh 2.101.0, glab 1.119.0",
      "Claude Code: 2.1.327",
      "Orca (optional): Orca is not installed. Download it from https://github.com/stablyai/orca/releases.",
      "Every required item is present.",
    ]);
    expect(code).toBe(0);
  });

  it("never runs graphify and never prints Graphify", async () => {
    const { out, io, full, calls } = setup();
    await doctor(io, full);
    expect(calls.some((c) => c.startsWith("graphify"))).toBe(false);
    expect(out.stdout).not.toMatch(/graphify/i);
    expect(out.stderr).not.toMatch(/graphify/i);
  });

  it("prints how to install git when it is missing and returns 1", async () => {
    const { out, io, full } = setup({ "git --version": { kind: "missing" } });
    const code = await doctor(io, full);
    expect(out.stdout).toContain("git: missing. Run \"xcode-select --install\".");
    expect(out.stdout).toContain("1 required item needs attention.");
    expect(code).toBe(1);
  });

  it("returns 1 when neither gh nor glab is present", async () => {
    const { out, io, full } = setup({
      "gh --version": { kind: "missing" },
      "glab --version": { kind: "missing" },
    });
    const code = await doctor(io, full);
    expect(out.stdout).toContain("Forge client: gh missing, glab missing.");
    expect(code).toBe(1);
  });

  it("accepts one forge client", async () => {
    const { out, io, full } = setup({ "glab --version": { kind: "missing" } });
    const code = await doctor(io, full);
    expect(out.stdout).toContain("Forge client: gh 2.101.0, glab missing\n");
    expect(code).toBe(0);
  });

  it("reports a Node version below engines.node as too old", async () => {
    const { out, io, full } = setup({}, { nodeVersion: "16.1.0" });
    const code = await doctor(io, full);
    expect(out.stdout).toContain("Node: 16.1.0 is too old. cstack needs >=18.");
    expect(code).toBe(1);
  });

  it("asks the Orca program that the environment of its input names", async () => {
    const { io, full, calls } = setup({}, { env: { ORCA_CLI_COMMAND: "orca-of-the-input" } });
    await doctor(io, full);
    expect(calls).toContain("orca-of-the-input --version");
  });

  it("reports a command that never answers and checks the next items", async () => {
    const { out, io, full, calls } = setup({ "claude --version": { kind: "timeout" } });
    const code = await doctor(io, full);
    expect(out.stdout).toContain("Claude Code: did not answer within 5 seconds");
    expect(calls).toContain("orca --version");
    expect(code).toBe(1);
  });

  it("reports an answer without a version as present", async () => {
    const { out, io, full } = setup({
      "claude --version": { kind: "ok", stdout: "hello\n" },
    });
    await doctor(io, full);
    expect(out.stdout).toContain("Claude Code: present, version unknown");
  });

  it("never runs git when the developer tools are missing and git is /usr/bin/git", async () => {
    const { out, io, full, calls } = setup(
      { "xcode-select -p": { kind: "failed", exitCode: 2 } },
      { findOnPath: () => "/usr/bin/git" },
    );
    const code = await doctor(io, full);
    expect(calls).not.toContain("git --version");
    expect(out.stdout).toContain("git: missing. Run \"xcode-select --install\".");
    expect(code).toBe(1);
  });

  it("runs git when the developer tools are missing but git is elsewhere", async () => {
    const { out, io, full, calls } = setup({
      "xcode-select -p": { kind: "failed", exitCode: 2 },
    });
    const code = await doctor(io, full);
    expect(calls).toContain("git --version");
    expect(out.stdout).toContain("git: 2.55.0");
    expect(code).toBe(0);
  });
});

describe("doctor on Linux", () => {
  it("names Linux on the first line and returns 0 when every item is present", async () => {
    const { out, io, full, calls } = setupLinux();
    const code = await doctor(io, full);
    expect(firstLine(out.stdout)).toBe("Operating system: Linux");
    expect(out.stdout).toContain("Every required item is present.");
    expect(calls).not.toContain("sw_vers -productVersion");
    expect(code).toBe(0);
  });

  it("says WSL 2 when WSL_DISTRO_NAME is set", async () => {
    const { out, io, full } = setupLinux({}, { env: { WSL_DISTRO_NAME: "Ubuntu" } });
    const code = await doctor(io, full);
    expect(firstLine(out.stdout)).toBe("Operating system: Linux inside WSL 2");
    expect(code).toBe(0);
  });

  it("says WSL 2 when only the kernel release names it", async () => {
    const { out, io, full } = setupLinux(
      {},
      { kernelRelease: "5.15.167.4-microsoft-standard-WSL2" },
    );
    await doctor(io, full);
    expect(firstLine(out.stdout)).toBe("Operating system: Linux inside WSL 2");
  });

  it("does not say WSL 2 for an empty WSL_DISTRO_NAME or a WSL 1 kernel", async () => {
    const { out, io, full } = setupLinux(
      {},
      { env: { WSL_DISTRO_NAME: "" }, kernelRelease: "4.4.0-19041-Microsoft" },
    );
    await doctor(io, full);
    expect(firstLine(out.stdout)).toBe("Operating system: Linux");
  });

  it("runs a git at /usr/bin/git and never runs xcode-select", async () => {
    const { out, io, full, calls } = setupLinux();
    await doctor(io, full);
    expect(out.stdout).toContain("git: 2.55.0");
    expect(calls).toContain("git --version");
    expect(calls).not.toContain("xcode-select -p");
  });

  it("names the package manager when git is missing", async () => {
    const { out, io, full } = setupLinux({ "git --version": { kind: "missing" } });
    const code = await doctor(io, full);
    expect(out.stdout).toContain(
      'git: missing. Install git with the package manager of your system, such as "sudo apt install git".\n',
    );
    expect(out.stdout).not.toMatch(/brew|xcode-select/);
    expect(code).toBe(1);
  });

  it("points to the install pages of gh and glab when both are missing", async () => {
    const { out, io, full } = setupLinux({
      "gh --version": { kind: "missing" },
      "glab --version": { kind: "missing" },
    });
    const code = await doctor(io, full);
    expect(out.stdout).toContain(
      "Forge client: gh missing, glab missing. Install gh from https://github.com/cli/cli/blob/trunk/docs/install_linux.md for GitHub, or glab from https://gitlab.com/gitlab-org/cli/-/blob/main/docs/installation_options.md for GitLab.\n",
    );
    expect(out.stdout).not.toMatch(/brew|xcode-select/);
    expect(code).toBe(1);
  });
});

describe("doctor on other systems", () => {
  it("sends native Windows to WSL 2 and returns 1", async () => {
    const { out, io, full, calls } = setup({}, { platform: "win32" });
    const code = await doctor(io, full);
    expect(firstLine(out.stdout)).toBe(
      "Operating system: cstack runs on Windows only inside WSL 2. Install WSL 2, then install cstack inside it. The guide https://github.com/gambitl/claude-code-stack/blob/main/docs/guide/windows.md explains each step.",
    );
    expect(calls).not.toContain("sw_vers -productVersion");
    expect(calls).not.toContain("xcode-select -p");
    expect(code).toBe(1);
  });

  it("names the supported systems on any other platform", async () => {
    const { out, io, full } = setup({}, { platform: "freebsd" });
    const code = await doctor(io, full);
    expect(firstLine(out.stdout)).toBe(
      "Operating system: freebsd is not supported. cstack runs on macOS, Linux and Windows through WSL 2.",
    );
    expect(code).toBe(1);
  });

  it("names the supported systems when sw_vers is missing on a Mac", async () => {
    const { out, io, full } = setup({ "sw_vers -productVersion": { kind: "missing" } });
    const code = await doctor(io, full);
    expect(firstLine(out.stdout)).toBe(
      "Operating system: missing. cstack runs on macOS, Linux and Windows through WSL 2.",
    );
    expect(code).toBe(1);
  });
});

describe("nodeIsTooOld", () => {
  it("compares major, minor and patch", () => {
    expect(nodeIsTooOld("17.9.9", ">=18")).toBe(true);
    expect(nodeIsTooOld("18.0.0", ">=18")).toBe(false);
    expect(nodeIsTooOld("18.1.0", ">=18.2")).toBe(true);
    expect(nodeIsTooOld("18.2.0", ">=18.2")).toBe(false);
    expect(nodeIsTooOld("18.2.3", ">=18.2.4")).toBe(true);
    expect(nodeIsTooOld("19.0.0", ">=18.2.4")).toBe(false);
  });

  it("throws on a form it does not understand", () => {
    expect(() => nodeIsTooOld("18.0.0", "^18")).toThrow();
    expect(() => nodeIsTooOld("18.0.0", ">=18 <28")).toThrow();
  });

  it("understands the engines.node of the real package.json", () => {
    const pkg = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8"),
    ) as { engines: { node: string } };
    expect(() => nodeIsTooOld("99.0.0", pkg.engines.node)).not.toThrow();
  });
});
