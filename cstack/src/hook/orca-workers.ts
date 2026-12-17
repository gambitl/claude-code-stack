import { repositoryRoot } from "../run-locate.js";
import { readSettings } from "../settings.js";
import { commandsOf } from "./shell.js";
import type { Answer, KnownRole, Refusal, Rule, RuleResult, ToolCall } from "./rule.js";

const PROGRAMS = new Set(["orca", "orca-dev", "orca-ide", "$ORCA_CLI_COMMAND", "${ORCA_CLI_COMMAND}"]);
const isOrca = (word: string): boolean => PROGRAMS.has(word) || /\/orca(?:-dev|-ide)?$/.test(word);

// WHY: Orca takes options before and between its command words, and only these two take the next word as their value.
const OPTIONS_WITH_VALUE = new Set(["--environment", "--pairing-code"]);

// WHY: ADR-CCR-B. These commands create a worker or an agent terminal. The commands that a worker uses to ask its
// coordinator and to report its end, and the tracker commands, are not here, so they pass.
const STARTS_AN_AGENT = new Set([
  "orchestration worker-start",
  "orchestration dispatch",
  "orchestration coordinator-start",
  "agent launch",
  "terminal create",
  "terminal split",
  "claude-teams",
  "automations create",
  "automations run",
  "automations watch-pr",
]);

const ROLES: readonly KnownRole[] = ["main session", "builder", "CTO advisor", "independent reviewer", "plugin helper"];

interface OrcaCommand {
  words: string[];
  args: string[];
}

function orcaCommands(call: ToolCall): OrcaCommand[] {
  const command = call.input.command;
  if (call.tool !== "Bash" || typeof command !== "string") return [];
  return commandsOf(command, isOrca).map((args) => {
    const words: string[] = [];
    for (let i = 0; i < args.length; i++) {
      if (!args[i].startsWith("-")) words.push(args[i]);
      else if (OPTIONS_WITH_VALUE.has(args[i])) i++;
    }
    return { words, args };
  });
}

/** The commands of the list, and `worktree create` when it starts an agent. */
function commandName(c: OrcaCommand): string | undefined {
  const name = c.words[0] === "claude-teams" ? "claude-teams" : `${c.words[0]} ${c.words[1]}`;
  if (STARTS_AN_AGENT.has(name)) return name;
  const agentOption = c.args.some((a) => /^--(?:agent|prompt)(?:=|$)/.test(a));
  return name === "worktree create" && agentOption ? name : undefined;
}

function agentValues(args: string[]): string[] {
  const values: string[] = [];
  args.forEach((a, i) => {
    if (a === "--agent" && i + 1 < args.length) values.push(args[i + 1]);
    else if (a.startsWith("--agent=")) values.push(a.slice("--agent=".length));
  });
  return values;
}

const WHY = (what: string): string =>
  `This cstack run refuses \`orca ${what}\`, because a helper of a run is always a sub-agent of the harness, never an Orca worker. Launch a sub-agent with the \`Agent\` tool instead. Only the main session may start the independent reviewer through Orca, when the \`review\` setting names an agent other than \`claude\`. The one form that stays allowed for it is \`orca orchestration worker-start\` with \`--agent\` set to the agent of the \`review\` setting. If you cannot go on without it, stop and report the refusal, and do not try another form of the command.`;

const UNREADABLE = (what: string): string =>
  `cstack cannot read \`.cstack/settings.json\`, so it cannot tell whether \`orca ${what}\` starts the independent reviewer. Look at the call before you answer.`;

/** The `review` agent, or undefined when the settings cannot be read. */
function reviewAgent(cwd: string): string | undefined {
  try {
    return readSettings(repositoryRoot(cwd)).values.review.agent;
  } catch {
    return undefined;
  }
}

const RANK = { allow: 0, ask: 1, deny: 2 } as const;

/** Refuses, for every agent, the `orca` commands that start a worker or an agent terminal, except the independent reviewer. */
// WHY: ADR-CCR-B, docs/decisions/ADR-CCR-B-what-the-hook-refuses-during-a-run.md. The settings are read only for a
// worker-start call that can match the exception, and a failed read asks the main session and still denies every sub-agent.
export const orcaWorkers: Rule = {
  name: "orca-workers",
  check(call, run): RuleResult {
    const rows: Record<KnownRole, Answer> = Object.fromEntries(ROLES.map((r) => [r, { decision: "allow" }])) as Record<KnownRole, Answer>;
    let other: Refusal | undefined;
    for (const c of orcaCommands(call)) {
      const name = commandName(c);
      if (name === undefined) continue;
      const deny: Refusal = { decision: "deny", reason: WHY(name), quote: ["orca", ...c.args].join(" ") };
      let main: Answer = deny;
      const agents = agentValues(c.args);
      if (name === "orchestration worker-start" && agents.length > 0 && agents.every((a) => a !== "claude")) {
        const review = reviewAgent(run.cwd);
        if (review === undefined) main = { decision: "ask", reason: UNREADABLE(name), quote: deny.quote };
        else if (review !== "claude" && agents.every((a) => a === review)) main = { decision: "allow" };
      }
      for (const role of ROLES) {
        const next = role === "main session" ? main : deny;
        if (RANK[next.decision] > RANK[rows[role].decision]) rows[role] = next;
      }
      other = deny;
    }
    return other === undefined ? { decision: "allow" } : { byRole: rows, otherAgent: other };
  },
};
