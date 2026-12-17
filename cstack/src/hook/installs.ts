import { commandsOf } from "./shell.js";
import type { Answer, Rule } from "./rule.js";

type Tool = "npm" | "yarn" | "pnpm" | "pip" | "uv" | "poetry" | "cargo" | "go";
interface Refused {
  tool: Tool;
  what: string;
}

const SAFE: Record<Tool, { sentence: string; example: string }> = {
  npm: { sentence: "To install what the lock file lists, use `npm ci` instead.", example: "npm install <name>" },
  yarn: {
    sentence: "To install what the lock file lists, use `yarn install --frozen-lockfile`, or `yarn install --immutable` on Yarn 2 and later, instead.",
    example: "yarn add <name>",
  },
  pnpm: { sentence: "To install what the lock file lists, use `pnpm install --frozen-lockfile` instead.", example: "pnpm add <name>" },
  pip: { sentence: "To install what a requirements file lists, use `pip install -r <file>` instead.", example: "pip install <name>" },
  uv: { sentence: "To install what the lock file lists, use `uv sync --locked` instead.", example: "uv add <name>" },
  poetry: { sentence: "To install what the lock file lists, use `poetry install` instead.", example: "poetry add <name>" },
  cargo: { sentence: "To download what the lock file lists, use `cargo fetch` instead.", example: "cargo add <name>" },
  go: { sentence: "To download what `go.sum` lists, use `go mod download` instead.", example: "go get <name>" },
};

const WHY = ({ tool, what }: Refused): string =>
  `This cstack run refuses \`${what}\`, because it can add, remove or update a dependency, or rewrite a lock file. A new dependency, or a change of the lock file, needs the approval of the user, so it is a stop on the topic \`security\`. ${SAFE[tool].sentence} After the user approves it, the user runs the install themselves, for example with \`! ${SAFE[tool].example}\` in Claude Code. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.`;

/** The index of the first word that is not an option, skipping the value of each option that takes one. */
function subcommandAt(args: string[], withValue: readonly string[], skip: (word: string) => boolean = () => false): number {
  let i = 0;
  while (i < args.length && (args[i]!.startsWith("-") || skip(args[i]!))) i += withValue.includes(args[i]!) ? 2 : 1;
  return i;
}

const set = (words: string): ReadonlySet<string> => new Set(words.split(" "));
const has = (args: string[], ...words: string[]): boolean => args.some((a) => words.includes(a));

const PIP_VALUE = ["-r", "--requirement", "-c", "--constraint", "-t", "--target", "-i", "--index-url", "--extra-index-url", "-f", "--find-links", "--prefix", "--root", "--cache-dir", "--python", "--log", "--proxy"];
const isLocalPath = (target: string): boolean => target.startsWith(".") || (target.includes("/") && !target.includes("://"));

/** True when `pip install` has a target that is not a local path, such as a package name or a URL. */
function installsPackage(rest: string[]): boolean {
  const targets: string[] = [];
  for (let i = 0; i < rest.length; i++) {
    const w = rest[i]!;
    if (w === "-e" || w === "--editable") targets.push(rest[++i] ?? ".");
    else if (w.startsWith("--editable=")) targets.push(w.slice("--editable=".length));
    else if (/^-e./.test(w)) targets.push(w.slice(2));
    else if (PIP_VALUE.includes(w)) i++;
    else if (!w.startsWith("-")) targets.push(w);
  }
  return targets.some((t) => !isLocalPath(t));
}

function pip(args: string[]): Refused | undefined {
  const i = subcommandAt(args, ["--python", "--cache-dir", "--log", "--proxy"]);
  const sub = args[i];
  if (sub === "uninstall") return { tool: "pip", what: "pip uninstall" };
  if (sub === "install" && installsPackage(args.slice(i + 1))) return { tool: "pip", what: "pip install" };
  return undefined;
}

/** `python -m pip ...`: only options come before `-m`. */
function python(args: string[]): Refused | undefined {
  for (let i = 0; i < args.length; i++) {
    const w = args[i]!;
    if (w === "-m") return args[i + 1] === "pip" ? pip(args.slice(i + 2)) : undefined;
    if (w === "-W" || w === "-X") i++;
    else if (w === "-c" || !w.startsWith("-")) return undefined;
  }
  return undefined;
}

const NPM = set("install add i in ins inst insta instal isnt isnta isntal isntall install-test it uninstall unlink remove rm r un update u up upgrade udpate dedupe ddp prune link ln");
const YARN = set("add remove up upgrade upgrade-interactive dedupe");
const PNPM = set("add remove rm uninstall un update up upgrade dedupe link ln");
const POETRY = set("add remove update lock");
const CARGO = set("add remove rm update install generate-lockfile");

const CHECKS: Record<string, (args: string[]) => Refused | undefined> = {
  npm(args) {
    const i = subcommandAt(args, ["--prefix", "-C", "--workspace", "-w", "--userconfig", "--cache", "--registry", "--loglevel"]);
    const sub = args[i];
    if (sub === undefined) return undefined;
    if (sub === "audit" && args[i + 1 + subcommandAt(args.slice(i + 1), [])] === "fix") return { tool: "npm", what: "npm audit fix" };
    return NPM.has(sub) ? { tool: "npm", what: `npm ${sub}` } : undefined;
  },
  yarn(args) {
    const i = subcommandAt(args, ["--cwd"]);
    const sub = args[i];
    if (sub === "workspace") {
      // `yarn workspace <name> add x` adds a dependency to one workspace of the project.
      const rest = args.slice(i + 2);
      const inner = rest[subcommandAt(rest, [])];
      return inner !== undefined && YARN.has(inner) ? { tool: "yarn", what: `yarn ${inner}` } : undefined;
    }
    if (sub !== undefined && YARN.has(sub)) return { tool: "yarn", what: `yarn ${sub}` };
    if ((sub === undefined || sub === "install") && !has(args, "--frozen-lockfile", "--immutable")) return { tool: "yarn", what: sub === undefined ? "yarn" : "yarn install" };
    return undefined;
  },
  pnpm(args) {
    const sub = args[subcommandAt(args, ["-C", "--dir", "--filter", "-F"])];
    if (sub !== undefined && PNPM.has(sub)) return { tool: "pnpm", what: `pnpm ${sub}` };
    if ((sub === "install" || sub === "i") && !has(args, "--frozen-lockfile")) return { tool: "pnpm", what: `pnpm ${sub}` };
    return undefined;
  },
  pip,
  uv(args) {
    const i = subcommandAt(args, ["--directory", "--project", "--cache-dir", "--config-file"]);
    const sub = args[i];
    if (sub === "add" || sub === "remove") return { tool: "uv", what: `uv ${sub}` };
    if (sub === "lock" && !has(args, "--check", "--locked")) return { tool: "uv", what: "uv lock" };
    if (sub === "sync" && !has(args, "--locked", "--frozen")) return { tool: "uv", what: "uv sync" };
    return sub === "pip" ? pip(args.slice(i + 1)) : undefined;
  },
  poetry(args) {
    const sub = args[subcommandAt(args, ["--directory", "-C", "--project", "-P"])];
    return sub !== undefined && POETRY.has(sub) ? { tool: "poetry", what: `poetry ${sub}` } : undefined;
  },
  cargo(args) {
    const sub = args[subcommandAt(args, ["-C", "--config", "-Z"], (w) => w.startsWith("+"))];
    return sub !== undefined && CARGO.has(sub) ? { tool: "cargo", what: `cargo ${sub}` } : undefined;
  },
  go(args) {
    const i = subcommandAt(args, ["-C"]);
    const sub = args[i];
    if (sub === "get" || sub === "install") return { tool: "go", what: `go ${sub}` };
    if (sub === "mod" && args[i + 1 + subcommandAt(args.slice(i + 1), [])] === "tidy") return { tool: "go", what: "go mod tidy" };
    return undefined;
  },
  python,
  python3: python,
  pip3: pip,
};

/** Refuses, for every agent, the install commands that can add, remove or update a dependency, or rewrite a lock file. */
// WHY: a new dependency is a decision of the user, so the run refuses the install and the user runs it. The policy is in
// docs/decisions/ADR-CCR-B-what-the-hook-refuses-during-a-run.md. The parser limits (`sudo`, `sh -c`) are in
// docs/decisions/ADR-PVL-B-which-guard-does-what.md.
export const installs: Rule = {
  name: "installs",
  check(call): Answer {
    const command = call.input.command;
    if (call.tool !== "Bash" || typeof command !== "string") return { decision: "allow" };
    for (const [name, check] of Object.entries(CHECKS)) {
      for (const args of commandsOf(command, (word) => word === name || word.endsWith(`/${name}`))) {
        const refused = check(args);
        if (refused !== undefined) return { decision: "deny", reason: WHY(refused), quote: [name, ...args].join(" ") };
      }
    }
    return { decision: "allow" };
  },
};
