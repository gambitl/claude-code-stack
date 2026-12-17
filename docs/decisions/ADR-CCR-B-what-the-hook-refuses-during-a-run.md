# ADR-CCR-B: What the hook refuses during a run

Status: accepted, 2026-12-17.
Ticket: https://github.com/gambitl/claude-code-stack/issues/300

## Context

During a run of `resolve-issue`, Claude Code calls `cstack hook pre-tool-use` before some tool calls. The hook asks a list of rules, and each rule answers "allow", "ask" or "deny". Epic #294 adds rules to this list.

Three of these rules depend on the agent that makes the call. A sub-agent must not start an Orca worker. Only the main session may launch the independent reviewer. Only the main session and the builder may run `cstack page save`. Today the hook cannot give these answers, for two reasons.

First, the hook never runs when an agent launches a sub-agent, because its matcher lists only `Bash|Edit|Write`. Second, `roleOf()` puts the builder, the CTO advisor and the independent reviewer in one role, the plugin helper. A helper that the builder starts, such as `general-purpose`, has an unknown role. Under ADR-PVL-D, a rule cannot refuse an unknown agent. It can only ask, unless every row of its table agrees.

The maintainer also decided on 2026-12-17 how an approved dependency is installed. This record keeps that decision, because the install rule of the epic depends on it.

## Options

For the shape of a rule:

1. Pass the agent type to `check()`. Every rule would then handle an unknown agent itself. ADR-PVL-D rejected this for option 1, because a rule that forgets it would guess.
2. Add the three agents as known roles, and add an optional `otherAgent` refusal to a table. `judge()` stays the only code that decides for an unknown agent.
3. Let `otherAgent` hold any answer. An unknown agent could then get "allow" where a known sub-agent gets "deny". This was rejected.
4. Count every unknown agent as a plugin helper. This would change the answer of `reportRoles` for an unknown agent from "ask" to a decision. This was rejected.

For the name of the launch tool: Claude Code renamed `Task` to `Agent` in version 2.1.63. A check on Claude Code 2.1.351 showed that the hook input names the tool `Agent`, and that a matcher of `Task` only aliases it. The hook already needs version 2.1.295 or later.

## Decision

We use option 2 for the shape of a rule.

- The known roles are the main session, the builder, the CTO advisor, the independent reviewer and the plugin helper. The exact agent types are `resolve-issue:builder`, `resolve-issue:cto-review` and `resolve-issue:pr-reviewer`. The plugin helper keeps every other type that starts with `resolve-issue:`.
- A table may hold `otherAgent`, a "deny" with a string reason and an optional string quote. For an unknown agent, `judge()` uses it. Without it, `judge()` asks, as ADR-PVL-D says. `judge()` keeps the only default for an unknown agent, so a rule that forgets this case still asks.
- `known()` checks `otherAgent` at run time. Anything other than such a "deny" makes the rule count as an unknown answer, which is an "ask". So an unknown agent never gets "allow" through `otherAgent`.
- The matcher of the hook is now `Bash|Edit|Write|Agent`. The helper `launchedAgent()` in `cstack/src/hook/launch.ts` reads the type that an `Agent` call launches, so that a rule does not parse the input itself.

The policy of the epic for the following topics is recorded here, and the tickets named below build it.

- **Install commands.** During a run, the hook refuses, for every role, a short and explicit list of commands that can add, remove or update a dependency, or rewrite the lock file. The lock file pins the exact version of each dependency, such as `package-lock.json`. The safe forms that install from the lock file stay allowed, such as `npm ci`. The exact list lives in the rule that ticket #301 adds to `cstack/src/hook/`. This record does not copy it. The maintainer decided on 2026-12-17 to run an approved install themselves, for example with `! npm install <name>` in Claude Code. So the run state gets no new field, and the hook stays strict.
- **Orca.** During a run, no agent may start an Orca worker or an agent terminal. The one exception is the main session, which may start the independent reviewer as an Orca worker when the `review` setting names an agent other than `claude`. The commands that a worker uses to ask its coordinator and to report its end stay allowed. Ticket #302 builds this rule.
- **Roles.** Only the main session launches `resolve-issue:pr-reviewer`. Only the main session and the builder run `cstack page save`. Ticket #303 builds these rules.

Ticket #300 itself refuses nothing new. The builder and its helpers keep the freedom to launch any sub-agent, and a test of the suite checks it.

## Consequences

A main session started with `claude --agent <name>` carries an `agent_type`, so the hook treats it as an unknown agent. An `otherAgent` refusal then applies to it. A run of `resolve-issue` is not meant to start that way.

The new matcher applies only after `cstack skills install` runs again and a new Claude Code session starts. Before that, the hook never sees the launch of a sub-agent.

Every launch of a sub-agent now goes through the hook. When a rule fails, or when the hook cannot write its trace or its log, a sub-agent whose permission mode cannot show a prompt gets a "deny" for that launch. This is the fail-closed behaviour of ADR-PVL-D. When the hook cannot read its input or the git folders, it asks, even for such a sub-agent.

When someone adds a known role later, every table stops compiling until its rule decides for that role.
