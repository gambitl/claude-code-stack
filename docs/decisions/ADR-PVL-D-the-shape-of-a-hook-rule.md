# ADR-PVL-D: The shape of a hook rule

Status: accepted, 2026-12-05. Ticket #263 changed it in part on 2026-12-16. The rule about `git push` gives one answer to every caller. Ticket #300 changed it in part on 2026-12-17. There are now five known roles, and a table can refuse an unknown agent with `otherAgent`. ADR-CCR-B explains why.
Ticket: https://github.com/gambitl/claude-code-stack/issues/145

## Context

Claude Code runs `cstack hook pre-tool-use` before each Bash, Edit and Write call of a run. The command asks a list of rules about the call. Ticket #145 ships the list empty. Two later tickets add rules: #146 adds the git rules, and #147 protects the records of a run.

Some rules give the same answer for every agent. For example, `git stash` is refused for everybody. Other rules depend on the agent that made the call. For example, `git push` is refused for every agent, but the executor gets a permission prompt instead.

The hook finds the agent from the `agent_type` field of its input. Sometimes that field does not name a known agent. Decision 4 of the epic #137 says that the hook then asks the user instead of guessing.

So the shape of a rule must settle one thing. When a rule depends on the agent and the agent is unknown, which code asks the user?

## Options

1. A rule receives the role, unknown included, and decides. Every rule then has to handle the unknown role itself. A rule that forgets it would guess, which decision 4 forbids.
2. A rule declares a fixed flag that says it needs the role. The hook then asks about every call of an unknown agent, even a call like `ls` that the rule does not care about.
3. A rule returns one answer, or a function that takes a known role and returns an answer. The hook calls that function only with a known role, and asks otherwise. A `default:` branch inside the function can quietly cover a role that someone adds later.
4. A rule returns one answer, or a table with one answer for each known role. A pure function, `judge()`, picks the row of the role. When the role is unknown, `judge()` asks the user. TypeScript makes each table name every known role.

A pair of functions for each rule, one that matches the call and one that decides, was also rejected. It parses the command twice.

## Decision

We use option 4.

- A rule has a name and a function `check(call, run)`. The `call` argument holds the tool name and the tool input. The `run` argument holds the working folder, the two git folders, the plan file and the run folder. A rule never receives the role.
- `check` returns one answer, or `{ byRole: ... }` with one answer for each known role. An answer is "allow", or it is "deny" or "ask" with a reason.
- The known roles are the main session, the executor, an implementer and another helper of the plugin. Any other caller has an unknown role.
- `judge()` picks the row of the role. When the role is unknown, it answers "ask" for that rule.
- When every row of a table holds the same answer, `judge()` uses that answer whatever the role, because the role cannot change it.
- When several rules answer, the strictest answer wins: "deny" comes first, then "ask", then "allow". A rule that throws counts as an "ask".
- `judge()` reads no git and no file. The command around it reads the input, finds the run, writes the log and prints the answer.
- The types and `judge()` live in `cstack/src/hook/rule.ts`. The list of rules lives in `cstack/src/hook/rules.ts`.

## Consequences

A rule returns a table only for the calls that it matched. So an agent with an unknown role is asked about only when its call matters to a rule. For example, a built-in agent that runs `ls` during a run never gets a prompt from the hook.

When someone adds a known role later, every table stops compiling until its rule decides for that role.

A rule only answers. So the trace of #147, which the hook writes at the first call of a run, belongs in the command next to the log, not in a rule.

`check` is synchronous. A rule that needs a file, such as a rule that resolves symbolic links, uses synchronous calls. A rule that throws makes the call ask. So a rule that resolves the path of a `Write` must handle a file that does not exist yet.

The four known roles put the independent reviewer in the same row as the other helpers of the plugin. A rule that must treat it apart needs a new known role, and the compiler then shows every table to update.

## Amendment of 2026-12-07

Ticket #146 adds an optional field `quote` to the answers "deny" and "ask". It holds the part of the call that the rule matched. It is a string. `known()` keeps it, and a `quote` that is not a string makes the rule count as an unknown answer, which is an "ask". `Verdict` carries it.

The hook prints the reason of the rule, followed by the sentence "It matched this part of the command: <the part>.". The part is shortened and escaped by `quote()` in `cstack/src/settings.ts`. The log writes the same sentence with `[masked]` in place of the part. So `cstack audit` never shows the text of a command. The reason of a rule stays a fixed sentence of `cstack` with no text of the call.

The same ticket adds one more step after `judge()`. For a call of a sub-agent, an "ask" becomes a "deny" unless the field `permission_mode` of the hook input is `default`, `acceptEdits` or `auto`. ADR-PVL-B explains why.

## Amendment of 2026-12-07, ticket #147

The command writes the trace of the hook. It does so after it has read and parsed its input, so it knows the role and the permission mode, and before it calls `judge()`. The trace is the file `hook-trace.json` in the run folder. The command creates it with an exclusive create, so a later call leaves it as it is.

A trace that cannot be written makes the hook ask, as a log that cannot be written does. The main session gets an "ask". A sub-agent whose permission mode cannot show a prompt gets a "deny". The hook still judges the call and repeats the answer of the rule in its reason. It then tries to add the answer to the log under the rule `guard`.

The rule `run-records` is the first rule that resolves a path. It keeps `check` synchronous with `realpathSync.native`, and it resolves the longest part of the path that exists, so a file that does not exist yet is handled.

## Amendment of 2026-12-17, ticket #300

The known roles are now five: the main session, the builder, the CTO advisor, the independent reviewer and another helper of the plugin. `roleOf()` reads the first four from the exact `agent_type`. A table names all five rows, so the compiler shows each rule that must decide for the new roles. A rule still never receives the role or the agent type.

A table can also hold an optional `otherAgent`. It is a refusal, which means a "deny" with a string reason and an optional string quote. When the role is unknown and the table holds `otherAgent`, `judge()` uses it. Without `otherAgent`, `judge()` still asks, unless every row agrees. An `otherAgent` that is not such a refusal counts as an unknown answer, which is an "ask". So an unknown agent never gets a looser answer than an "ask".

The hook also runs before each launch of a sub-agent now. ADR-CCR-B records these changes and the rules that use them.
