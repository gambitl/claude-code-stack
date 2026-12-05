# Plan: #145 — V3-1: Add the hook command and ship it with the plugin

Format: cstack-plan/2
Written by: cstack 0.4.1
Date: 2026-12-05
Ticket: https://github.com/gambitl/claude-code-stack/issues/145
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/protect-the-verification-loop.md`), ADRs in `docs/decisions/`
Branch: gambitl/hook-command
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-05T14:07:16+01:00
Ready for review at: 2026-12-05T14:45:08+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Add a `cstack` command that Claude Code calls before each tool call during a run, and ship it with the plugin, so that the next two tickets can add their rules to it.

- **What the title means**: A hook is a command that Claude Code runs before a tool call, such as a shell command or a file edit. The hook can let the call through, refuse it, or ask the user. The hook command is `cstack hook pre-tool-use`. "Ship it with the plugin" means that the plugin folder holds a `hooks/hooks.json` file, which tells Claude Code to call that command.
- **Why we are doing it**: Today every rule of a run is a sentence in an agent prompt, and an agent can ignore a sentence. A hook runs every time, whatever the agent decides. This ticket builds the common part once: it reads the call, knows whether a run is in progress, answers, logs, and calls the user when something breaks.
- **For the user**: When the guard itself breaks, the session stops and asks you to come and look. It never lets the action through in silence.

**Goal.** This ticket adds `cstack hook pre-tool-use`, ships `hooks/hooks.json` in the plugin, and defines the shape of a rule. It ships no rule yet: #146 and #147 add them.

### Where things are today (read first)

* **Greenfield for the hook**: the repository has no `hooks.json` and no `PreToolUse` hook. The only hooks are in `config/settings.json` (line 33), which is a copy of the maintainer's own settings.
* **The spike**: #139 answers how Claude Code loads the hooks of this plugin, what `agent_type` holds, and what an "ask" answer does from a sub-agent and in bypass mode. Read its outcome comment first. The spike answered these questions on 2026-12-04, and the lines below follow its answers.
* **The install**: `cstack/src/commands/skills.ts` → `skills()` (line 116) copies each folder under `cstack/skills/` whole (line 199) into `~/.claude/skills/` (line 191). A new `cstack/skills/resolve-issue/hooks/hooks.json` ships as it is. `cstack/test/skills-package.test.ts` (lines 67 to 73) checks every file of the package byte for byte. The plugin loads from the skills folder through `cstack/skills/resolve-issue/.claude-plugin/plugin.json`.
* **The manifest**: `cstack/src/manifest.ts` → `COMMANDS` (lines 49 to 247), `CommandEntry` (lines 18 to 33) and `EXIT` (lines 3 to 16). Sub-words come from the usage string through `commandWords()` (lines 250 to 257), as in `"cstack unit red <n> ..."` (line 153).
* **The dispatch**: `cstack/src/cli.ts` → `HANDLERS` (lines 52 to 84) and `dispatchSubcommand()` (lines 123 to 133).
* **What every command must pass**: `cstack/test/cli.test.ts` (lines 286 to 293) and `cstack/test/manifest-implemented.test.ts` (lines 38 to 52) run each command with an unknown flag. It must return 2 and print its own usage line. So the command checks its arguments before it reads stdin or git.
* **How a command starts and ends**: ADR-SIC-H. `run(args, io)` is async, prints only through `io`, and returns the exit code. No code calls `process.exit()`.
* **Reading stdin**: `readStdin()` in `cstack/src/commands/report-submit.ts` (lines 13 to 23) is the only reader. It stops past `MAX_BYTES`, 65,536 bytes (line 9). It reaches the commands as `readInput` (`cstack/src/cli.ts`, line 67). The input of a `Write` call holds the whole file, so it can be larger than that limit.
* **The run state**: `cstack/src/run-state.ts` → `gitFolders()` (lines 80 to 90), `runFolder()` (lines 93 to 95), `currentRunPath()` (lines 98 to 100), which gives `<git dir>/cstack/current-run`, and `readCurrentRun()` (lines 115 to 122), which returns `undefined` outside a run.
* **Safe messages**: `quote()` in `cstack/src/settings.ts` (lines 112 to 116) escapes control characters and cuts a value to 60 characters. Use it for any text of the tool call that a message repeats.
* **The audit**: `cstack/src/commands/audit.ts` reads the run state (line 64) and passes `runFolder(...)` to `evaluateSteps` (line 130). `wholeFileLines()` in `cstack/src/audit/whole-file.ts` (lines 19 to 35) prints lines without a verdict. It is the closest model for the log of refusals. `cstack/src/audit/evaluate.ts` (lines 91 and 92) names the agents `resolve-issue:implementer` and `resolve-issue:implementer-escalation`.
* **The cost**: on 2026-12-03, `cstack version` took about 0.15 seconds warm and 0.44 seconds cold on the maintainer's machine. The spike measured about 0.3 seconds for the start of `cstack` through `sh -c`. The plugin is installed for the whole account, so its hook runs before every tool call of every session, in every repository.
* **The specification**: US-3 (AC1, AC2, AC7, AC8 and AC9) in `docs/projects/protect-the-verification-loop.md`, and decisions 1 and 4 of its section 9.

### Scope

1. Add `cstack hook pre-tool-use`, with its manifest entry, its usage line and its exit codes. It reads the hook input as JSON from stdin.
2. Add `cstack/skills/resolve-issue/hooks/hooks.json`. It declares a `PreToolUse` hook on the tools that run commands or write files: `Bash`, `Edit` and `Write`, plus any other file tool that the spike lists. Set `onFailure: "block"` and a timeout. The spike found that a failure, a timeout or a missing program then refuses the call and never asks the user. The command of the hook starts with `${CLAUDE_PLUGIN_ROOT}`.
3. In `hooks.json`, a shell command first checks whether `<git dir>/cstack/current-run` exists, with `git rev-parse --git-dir`. The literal path `.git/cstack/current-run` never finds the file in a worktree. The spike measured about 15 ms for the literal check, about 31 ms with `git rev-parse` and about 295 ms for starting `cstack`. When it does not, the shell command exits 0 at once, without starting `cstack`. It starts `cstack hook pre-tool-use` only during a run.
4. During a run, the command reads the input in full, even when it is larger than 65,536 bytes.
5. Define the shape of a rule. A rule gets the tool name, the tool input, the role of the agent and the run context. It returns "allow", "deny" with a reason, or "ask" with a reason. Keep the list of rules in one file. This ticket ships the list empty, and the tests pass their own rules.
6. Turn `agent_type` into a role: the main session, the executor, an implementer, another helper of the plugin, or unknown. Use the values that the spike found: `resolve-issue:executor`, `resolve-issue:implementer` and, by the same form, `resolve-issue:implementer-escalation`. In the main session both `agent_id` and `agent_type` are absent. Decide here whether an absent value means the main session, because otherwise a rule that needs the role asks at every call of the main session. When a rule needs the role and the role is unknown, the command asks the user instead of guessing.
7. A "deny" prints the JSON answer with `permissionDecision: "deny"` and a reason that the agent reads. An "ask" prints `permissionDecision: "ask"` with its reason.
8. When the command fails in a way it can catch, it answers "ask". Examples are bad JSON, a git error and a rule that throws. The reason says that the guard of the run failed and asks the user to come and look. During a run, the command never ends with exit 0 and no answer after a failure.
9. Append each "deny" and each "ask" to a log in the run folder. Each line holds the time, the agent, the tool, the rule and the reason. `cstack audit` prints these lines, as it prints the lines of `wholeFileLines()`.
10. The spike found that Claude Code does load hooks from the plugin folder, so `cstack skills install` needs no change. Skip this step.
11. Add a `WHY:` comment next to the list of rules. It says that the hook stops mistakes, not an agent that hides a command on purpose, and it points to ADR-PVL-B, which #146 writes.
12. Describe the command in `README.md` and in `cstack/src/manifest.ts`. Say in the install section of the README that the plugin ships a hook.

### Acceptance (TDD)

* `cstack/test/hook.test.ts`: write first a case where an input in a folder without `current-run` gives exit 0 and no output. See it fail, because the command does not exist, then pass.
* The same file: during a run, a rule that denies gives the "deny" answer with its reason. A rule that asks gives the "ask" answer.
* The same file: malformed JSON on stdin gives an "ask" with a reason, never an "allow". The same goes for a rule that throws and for a git error.
* The same file: an input larger than 65,536 bytes is read in full.
* The same file: during a run, a rule that needs the role of the agent asks the user when `agent_type` is missing.
* The same file: each "deny" and each "ask" adds one line to the log, and `cstack audit` on a fixture run prints it.
* A test runs the shell command of `hooks.json` in a folder without a run, with a fake `cstack` on the `PATH` that fails. The shell command exits 0, so it never started `cstack`.
* `cstack/test/cli.test.ts` and `cstack/test/manifest-implemented.test.ts` pass with the new entry.
* Negative: during a run, no failure of the command ends in a silent "allow".
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: M** · Blocked by: #139 · Feeds: #146, #147

---

### CTO review — the hook costs nothing outside a run and never fails open (2026-12-03)

1. The shell check of scope step 3 keeps the cost outside a run at a few milliseconds. The maintainer accepted this on 2026-12-03, because the plugin hook runs in every session of the account.
2. A failure that the command catches asks the user, and `onFailure: "block"` blocks the call when the failure cannot be caught. The maintainer decided on 2026-12-03 that a broken guard calls the user and never lets the action through.
3. An unknown `agent_type` makes a rule that needs the role ask the user (decision 4 of the specification). #146 relies on this for its rules about the implementer and the executor.

### Decisions already taken upstream

The decisions block of the epic #137, https://github.com/gambitl/claude-code-stack/issues/137, copied from its section "Open questions and decisions":

**Decisions taken on 2026-12-03.**

1. The hook stops mistakes, not an agent that hides a command on purpose. The checks of `cstack` at the commit and at the publish step stay the real safety net.
2. The publish step runs only the test files concerned, with the per-file test command.
3. Both checks reuse the marker of #101. Every `cstack` command refuses to run while a marker exists.
4. When `agent_type` is missing or unknown, the hook asks the user instead of guessing.
5. The publish step runs a failing case once more. A case that fails and then passes does not block, and the pull request body lists it as unstable.

The epic names three ADR candidates. None of them exists yet in `docs/decisions/`. ADR-PVL-A explains how `cstack` checks a test that changed after its red step, and #143 creates it. ADR-PVL-B explains which guard does what, and the limit of the hook, and #146 creates it. ADR-PVL-C explains which versions of the tests the publish step runs, and #144 creates it.

The ticket also names ADR-SIC-H, "How a cstack command starts and ends": `docs/decisions/ADR-SIC-H-how-a-cstack-command-starts-and-ends.md`.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. The same file: malformed JSON on stdin gives an "ask" with a reason, never an "allow". The same goes for a rule that throws and for a git error.
2. A test runs the shell command of `hooks.json` in a folder without a run, with a fake `cstack` on the `PATH` that fails. The shell command exits 0, so it never started `cstack`.
3. Negative: during a run, no failure of the command ends in a silent "allow".

## Dependencies

clear

## Code mapping

**Entry points and patterns.**

- The command list is `COMMANDS` in `cstack/src/manifest.ts`. It now runs from line 49 to line 263, so the line numbers of the ticket are out of date. A command with a group word, such as `cstack unit red <n>`, has its own entry and its own file, such as `unit-red.ts`. `commandWords()` (line 266) reads the words before the first `<`, `[`, `(` or `-`. So the usage `cstack hook pre-tool-use` gives the words `hook pre-tool-use`.
- The dispatch is `HANDLERS` in `cstack/src/cli.ts` (lines 53 to 86). A group such as `unit` goes through `dispatchSubcommand()` (lines 125 to 135), which prints `usage: cstack <group> <words>` and exits with 2 when the second word is unknown. A new `hook` key routes `pre-tool-use` to the new command.
- `cstack/test/cli.test.ts` (line 286) and `cstack/test/manifest-implemented.test.ts` (line 47) run every built entry with `--cstack-unknown-flag`. The command must exit with 2, print its own usage line, and never print the usage of its group. So the new command parses its arguments with `parseArgs` first, before it reads stdin or git, as `report-submit.ts` does (lines 30 to 36).
- `cstack/test/manifest.test.ts` (line 146) checks that the list holds nineteen built commands. The README says "nineteen commands" at line 63. Both go to twenty.
- `cstack/src/bin.ts` catches any error that `run` throws, prints `cstack: <message>` and sets exit code 1 (ADR-SIC-H). For the hook, exit code 1 is a failure that `onFailure: "block"` turns into a refusal without a prompt. So the hook command must catch every error itself and print an "ask" answer with exit code 0.
- `readStdin()` in `cstack/src/commands/report-submit.ts` (lines 13 to 23) stops once more than `MAX_BYTES` (65,536 bytes, line 9) has arrived, and returns `undefined` when stdin is a terminal. `cli.ts` passes it to `report submit` as `readInput` (line 68). The hook needs the whole input, so it needs a reader without that limit, or a limit argument.
- The run file: `currentRunPath()` in `cstack/src/run-state.ts` (line 98) gives `<git dir>/cstack/current-run`, and `readCurrentRun()` (line 115) returns `undefined` when the file does not exist. It throws a `RunStateError` when the file holds a name that is not a usable plan file name. `runFolder()` (line 93) gives `<common git dir>/cstack/runs/<plan name>`. Each of `currentRunPath()` and `runFolder()` starts one `git rev-parse` through `gitFolders()` (line 80), which throws a `RunStateError` outside a git repository.
- The run file stays after the last phase. Only `cstack next --new` removes it (`cstack/src/commands/next.ts`, line 128, through `clearCurrentRun()` in `cstack/src/run-progress.ts`, line 73). So by the ticket's definition, a worktree is "during a run" from the close of the ticket phase until `cstack next --new`.
- `quote()` in `cstack/src/settings.ts` (line 112) escapes a value with `JSON.stringify`, escapes the characters from U+007F to U+009F, and cuts the result at 60 characters.
- `localTime()` in `cstack/src/local-time.ts` (line 2) writes a time with its offset, such as `2026-12-05T10:00:00+01:00`.
- The audit: `cstack/src/commands/audit.ts` prints the verdict lines, then the lines of `wholeFileLines()` (line 145), but only once the build phase is over. These lines carry no verdict and never change the exit code. The test of those lines is the block "cstack audit, the check of the whole test file" in `cstack/test/audit.test.ts` (line 1574). It writes saved runs into `<common git dir>/cstack/runs/audit/` of the fixture run that `setup()` (line 173) builds.
- The agent names: `cstack/src/audit/evaluate.ts` holds `resolve-issue:implementer` (line 91) and `resolve-issue:implementer-escalation` (line 92), exported together as `IMPLEMENTER_TYPES` (line 93).
- The plugin: `cstack/skills/resolve-issue/.claude-plugin/plugin.json` names the plugin `resolve-issue`. The skill folder has no `hooks/` folder today. `skills()` in `cstack/src/commands/skills.ts` copies each shipped folder whole with `cp` (line 199). `cstack/test/skills-package.test.ts` checks a list of expected files (lines 45 to 64) and every file byte for byte (lines 67 to 73). `cstack/test/pack.test.ts` lists the files that `npm pack` must ship.
- Test helpers: `makeRepo()`, `git()` and `collect()` in `cstack/test/helpers/plan-repo.ts` make a temporary repository and collect the output of a command.

**Constraints.**

- Claude Code runs the plugin hook before every matching tool call of every session of the account, in every repository. Anything that fails before the run check, such as a missing script file, a script without its executable bit, or a shell error, is a failure that `onFailure: "block"` turns into a refusal. That would refuse every Bash, Edit and Write call of every session on the machine. So the part of the hook that runs outside a run must not be able to fail.
- When the hook prints `permissionDecision: "allow"`, Claude Code skips its own permission check. So the hook must print nothing when it allows a call. Then Claude Code goes on with its normal permission flow.
- The documentation that the spike read says that the default timeout of a command hook is 600 seconds, and that "deny" wins over "ask" when several hooks answer.
- The installed Claude Code here is 2.1.337. `onFailure: "block"` needs 2.1.295 or later.

**Risks.**

- `cstack/src/manifest.ts` and `cstack/src/cli.ts` change in most command tickets, and #141 and #142 of this wave touch shared modules. #141 changes `cstack/src/run-state.ts` and makes every command other than five print a warning on stderr while a marker of the run exists. If it merges first, `cstack hook pre-tool-use` must still print only its JSON answer on stdout. A warning on stderr is harmless for a hook that exits with 0.
- `cstack/test/audit.test.ts` is 1,696 lines long and changes often. Its `setup()` is local to that file, so a test of the audit lines fits best there.
- `cstack/test/pack.test.ts` runs the real `npm pack --dry-run`.

**Governing decisions.**

- Decisions 1 and 4 of the epic #137 (see "Decisions already taken upstream"): the hook stops mistakes, not an agent that hides a command, and a missing or unknown `agent_type` asks the user.
- ADR-SIC-H: `run(args, io)` is async, prints only through `io` and returns its exit code. No code calls `process.exit()`.
- ADR-SIC-B (`WHY:` at line 1 of `cstack/src/run-state.ts`): the run state lives under the common git folder, and `current-run` is one per worktree.
- ADR-RQG-C (`WHY:` at line 18 of `cstack/src/audit/whole-file.ts` and line 138 of `cstack/src/commands/audit.ts`): lines without a verdict never change the exit code of the audit.
- The `WHY:` comment of `cstack/src/commands/report-submit.ts` (line 1): an external text read from stdin is never passed to a shell or a command line. The hook input is such a text.
- ADR-PVL-B does not exist yet. #146 writes it, and the `WHY:` comment of this ticket points to it.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- When a command throws, `bin.ts` prints one line and sets exit code 1. Source: `cstack/src/bin.ts`, line 15: "process.exitCode = 1;"
- `onFailure: "block"` refuses the call on a crash, a timeout and a missing program, and never asks the user. Source: `docs/plans/2026-12-03-139-test-what-claude-code-does-with-the-hooks-of-a-plugin.md`, line 382: "refuses the call on a crash, a timeout and a missing program. It never asks the user."
- The default timeout of a command hook is 600 seconds. Source: `docs/plans/2026-12-03-139-test-what-claude-code-does-with-the-hooks-of-a-plugin.md`, line 119: "The default timeout of a command hook is 600 seconds."
- In the main session, the hook input has no `agent_id` and no `agent_type`. Source: `docs/projects/protect-the-verification-loop.md`, line 233: "and it has no `agent_id` and no `agent_type`"
- The only stdin reader stops once more than `MAX_BYTES` has arrived. Source: `cstack/src/commands/report-submit.ts`, line 20: "if (size > MAX_BYTES) break;"
- `MAX_BYTES` is 65,536 bytes. Source: `cstack/src/commands/report-submit.ts`, line 9: "export const MAX_BYTES = 65_536;"
- The run file of a worktree is `<git dir>/cstack/current-run`. Source: `cstack/src/run-state.ts`, line 99: "return join(gitFolders(cwd).gitDir, "cstack", "current-run");"
- The run folder is `<common git dir>/cstack/runs/<plan name>`. Source: `cstack/src/run-state.ts`, line 94: "return join(gitFolders(cwd).commonDir, "cstack", "runs", planFileName(planFile).slice(0, -3));"
- Only `cstack next --new` removes the run file, so it stays after the last phase. Source: `cstack/src/commands/next.ts`, line 128: "clearCurrentRun(options.cwd);"
- The command list holds nineteen built commands today. Source: `cstack/test/manifest.test.ts`, line 147: "expect(COMMANDS.filter((c) => c.built)).toHaveLength(19);"
- The README says that `cstack` has nineteen commands. Source: `README.md`, line 63: "`cstack` has nineteen commands."
- A test runs every built command with an unknown flag. Source: `cstack/test/cli.test.ts`, line 289: "const code = await run([...commandWords(entry), "--cstack-unknown-flag"], io);"
- The audit prints the lines without a verdict only once the build phase is over. Source: `cstack/src/commands/audit.ts`, line 143: "if (!leftOut.includes("build")) {"
- `cstack skills install` copies each shipped skill folder whole. Source: `cstack/src/commands/skills.ts`, line 199: "await cp(join(packageRoot, "skills", name), copy, { recursive: true });"
- The audit already names the agent type of the implementer. Source: `cstack/src/audit/evaluate.ts`, line 91: "const IMPLEMENTER = "resolve-issue:implementer";"
- A hook call with neither `agent_type` nor `agent_id` comes from the main session. Source: the user, on 2026-12-05
- A matcher made only of letters, digits and `|` is a list of exact tool names, so `Bash|Edit|Write` does not match `NotebookEdit` or `TodoWrite`. Source: the user, on 2026-12-05
- Claude Code runs a command hook with `sh -c` on macOS, in its current folder, and the timeout of a hook is in seconds. Source: the user, on 2026-12-05
- When a hook exits with 0 and prints nothing, the call goes on through the normal permission flow of Claude Code. Source: the user, on 2026-12-05
- Claude Code reads the decision of a hook only when its whole stdout is one JSON object and its exit code is 0. Source: the user, on 2026-12-05

## Decisions

- This ticket builds on the spike #139, which is done. Its outcome comment is https://github.com/gambitl/claude-code-stack/issues/139#issuecomment-7404143437. The comment of 2026-12-04 on #145 sums up the four facts that matter most. The body of #145 already follows the answers of the spike. (2026-12-05, from the brief of the run)
- When the hook itself fails, it asks the user. It never lets the call through. The user decided this on 2026-12-03. (2026-12-05, from the brief of the run)
- A normal refusal, when an agent breaks a rule, stays a plain "deny" that the agent reads. (2026-12-05, from the brief of the run)
- When `cstack` catches its own error, it prints an "ask" with a reason. When `cstack` is missing from the PATH of the hook during a run, the shell command of `hooks.json` catches it and prints an "ask" with a reason. For a failure that nobody can catch, such as a timeout of `cstack` or a crash of Node, `onFailure: "block"` refuses the call. (2026-12-05, from the brief of the run, changed by the user's answer on 2026-12-05)
- Decision 4 of the specification asks the user when `agent_type` is missing or unknown. (2026-12-05, from the brief of the run)
- Never install the hook on this machine. Never run `cstack skills install`, and never copy `hooks.json` into `~/.claude/`. (2026-12-05, from the brief of the run)
- Prove the hook with tests that pass their own hook input. Do not start a real Claude Code session to try the hook unless the user agrees in the chat. If the user agrees, run that session in auto permission mode, never in bypass mode. (2026-12-05, from the brief of the run)
- #146 fills the list of rules that this ticket ships empty. #147 protects the run records and stops the build when the hook left no trace. Do not build their parts. (2026-12-05, from the brief of the run)
- Four tickets of epic #137 run at the same time, each in its own worktree: #140, #141, #142 and #145. #141 and #145 both change `cstack/src/run-state.ts`. #142 changes the plan reader that other commands use. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-05, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-05, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-05, from the brief of the run)
- Every helper starts as a Claude Code sub-agent, and the units run one after the other. Never start an Orca worker for a helper. Nobody runs `orca orchestration`, `orca worktree create` or `orca worktree rm`, except the main conversation, which uses `orca orchestration` only to ask the coordinator about coordination and to send the final `worker_done`. (2026-12-05, from the brief of the run)
- The quality guards are part of `cstack`. `cstack unit red` checks each named test case, `cstack unit break` proves each negative criterion, and `cstack next --done plan` checks the facts of the plan. Do not apply them by hand on top. Follow the guides. (2026-12-05, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it, tell the user in the chat at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it in the chat. (2026-12-05, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-05, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-05, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-05, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-05, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-05, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-05, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-05, from the brief of the run)
- Run `cstack audit` and `cstack measure` with a home folder of their own. Create a temporary folder outside the repository, with a `.claude/projects` folder inside it. Copy into it only the session folder of this worktree from `~/.claude/projects/`, whose name is the path of the worktree with each character that is not a letter or a digit replaced by `-`. Run `cstack audit <plan file> --home <temporary folder>`, and the same option for `cstack measure`. Remove the temporary folder after the retrospective, and say in the retrospective that the run used it. (2026-12-05, from the brief of the run)
- Every stop of the skill goes to the user in the chat: the blocked-ticket stop, the question round, the approval gate of the plan and the questions after the build. Never answer them yourself, and never send them to the coordinator. Wait for the user's explicit approval at the gate. A French "oui", "ok" or "go" counts as approval. (2026-12-05, from the brief of the run)
- Talk to the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-05, from the brief of the run)
- Never merge the pull request. The user merges it. (2026-12-05, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`. Never read the session folders of the comparison runs, whose names start with `~/.claude/projects/-Users-` and contain `comparison`. (2026-12-05, from the brief of the run)
- When a helper may read session files, such as the CTO advisor or a reviewer, its prompt says that it may read only the session files of this run. (2026-12-05, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-05, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-05, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the user in the chat. (2026-12-05, from the brief of the run)
- Never run `npm install -g`, `npm link` or `cstack skills install` on this machine, and never change anything under `~/.claude/skills/`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-05, from the brief of the run)
- The repository is public. Never write employer or client names, work ticket keys, counts from work retrospectives, or a path from this machine, in files, commits, the pull request, ticket comments, the plan file or the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-05, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, then run `python3 -B scripts/private_names.py check <that file>`, which must exit with 0. Never print the private list. (2026-12-05, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. Never push a tag that starts with `v`. (2026-12-05, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", it is not a code failure. Rerun it with `gh run rerun <run id>`. (2026-12-05, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-05, from the brief of the run)
- When the run ends, whatever the ending, the main conversation reports once to the coordinator with `worker_done`. It names the pull request with its link and the state of its checks, or the reason the run stopped, and the path of the retrospective. It then stays available, because the coordinator may ask to update the branch after another pull request merges. (2026-12-05, from the brief of the run)
- When every rule allows the call, `cstack hook pre-tool-use` prints nothing and exits with 0. It never prints `permissionDecision: "allow"`, because that answer skips the normal permission check of Claude Code. With exit code 0 and no output, Claude Code goes on with its normal permission flow. Unit 2 builds it. (2026-12-05, assumption not asked)
- A "deny" prints `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"<reason>"}}` on stdout and exits with 0. An "ask" prints the same object with `"ask"`. Nothing else goes to stdout. Unit 2 builds it. (2026-12-05, assumption not asked)
- Every failure that the command catches gives an "ask". This covers input that is not valid JSON, input that is not an object with a string `tool_name` and an object `tool_input`, stdin that is a terminal, a git error, a run file that holds an unusable name, a rule that throws, and a log that cannot be written. The reason says that the guard of the run failed, names the kind of failure in cstack's own words, and asks the user to look before answering. Any text taken from the tool call goes through `quote()` of `cstack/src/settings.ts`. Unit 3 builds it, and unit 5 builds the case of the log. (2026-12-05, assumption not asked)
- Inside `cstack`, a git error counts as a failure, also outside a git repository, because the shell check of `hooks.json` starts `cstack` only after it found the run file. A folder where git works and the run file does not exist is outside a run: exit 0 and no output, before stdin is read. Unit 1 builds the case outside a run, and unit 3 builds the git error. (2026-12-05, assumption not asked)
- The command uses its own working folder, as the shell check does. Claude Code runs a hook in its current folder, and the `cwd` field of the input is not read. (2026-12-05, assumption not asked)
- The command reads stdin in full, with no size limit. `readStdin()` gets a limit argument whose default stays `MAX_BYTES`, so `cstack report submit` keeps its limit. Unit 3 builds it. (2026-12-05, assumption not asked)
- When several rules answer, "deny" wins over "ask", and "ask" wins over "allow", as Claude Code does with several hooks. A rule that throws counts as an "ask". Between two answers of the same kind, the first rule of the list gives the reason. The command writes one log line for each answer that it prints. Unit 2 builds the order of the answers, unit 3 the rule that throws, and unit 5 the log line. (2026-12-05, assumption not asked)
- When a rule says "deny" or "ask" and the log cannot be written, the command answers "ask". Its reason says that the log failed, and it repeats the reason of the rule. Unit 5 builds it. (2026-12-05, assumption not asked)
- The log is the file `hook-log.jsonl` in the run folder. Each line is one JSON object with the time from `localTime()`, the agent, the tool, the rule, the decision and the reason. The agent is the value of `agent_type`, or the words `main session`, or `unknown agent`. The command writes a line only into a run folder that exists. A missing run folder is a failure, so it gives an "ask". Unit 5 builds it. (2026-12-05, assumption not asked)
- `cstack audit` prints one line for each line of the log, after its other lines. These lines carry no verdict and never change the exit code. They are printed whatever phases are over, because a refusal can happen in any phase. Each field is escaped, so a control character in the log cannot reach the terminal. Unit 6 builds it. (2026-12-05, assumption not asked)
- The case that runs `cstack audit` on a fixture run goes into `cstack/test/audit.test.ts`, next to the lines of the whole test file, because its fixture `setup()` lives there. The cases of the log itself go into `cstack/test/hook.test.ts`. (2026-12-05, assumption not asked)
- The agent type names `resolve-issue:executor`, `resolve-issue:implementer` and `resolve-issue:implementer-escalation` live in one small module that the audit and the hook both import. The audit stops defining its own copy in `cstack/src/audit/evaluate.ts`, so no second copy remains. Unit 4 builds it. (2026-12-05, assumption not asked)
- The role of an agent is one of five values: the main session, the executor, an implementer, another helper of the plugin, or unknown. `resolve-issue:implementer` and `resolve-issue:implementer-escalation` are both an implementer. Any other value that starts with `resolve-issue:` is another helper of the plugin. Any other value of `agent_type` is unknown. Unit 4 builds it. (2026-12-05, assumption not asked)
- The usage line is `cstack hook pre-tool-use`. The command takes no flag. Its exit codes are 0, when it answered or had nothing to answer, and 2, when the command line is wrong. A crash that it does not catch still gives 1 through `bin.ts`. Unit 1 builds it. (2026-12-05, assumption not asked)
- The matcher of `hooks.json` is `Bash|Edit|Write`. The documentation of Claude Code says that a matcher made only of letters, digits and `|` is a list of exact tool names, so it does not match `NotebookEdit` or `TodoWrite`. The spike lists no other file tool, so no other tool is added. (2026-12-05, assumption not asked)
- The README says, in its install section, that the plugin ships a hook, that it runs before each Bash, Edit and Write call, that it does nothing outside a run, and that `onFailure: "block"` needs Claude Code 2.1.295 or later. The "Requirements" list does not change. Unit 8 writes it. (2026-12-05, assumption not asked)
- The role is "main session" only when the hook input has neither `agent_type` nor `agent_id`. A call with an `agent_id` but no `agent_type` has an unknown role. A session started with `claude --agent` carries an `agent_type`, and its value decides its role like any other. Unit 4 builds it. (2026-12-05, from the user)
- `cstack/skills/resolve-issue/hooks/hooks.json` declares one `PreToolUse` entry with the matcher `Bash|Edit|Write`. Its one command hook has `"type": "command"`, `"timeout": 30` and `"onFailure": "block"`. The plugin ships no script file for it. Unit 7 builds it. (2026-12-05, from the user)
- The command of the hook is plain POSIX shell, run by `sh -c`. It finds the git folder with `git rev-parse --git-dir`. When git fails or `<git dir>/cstack/current-run` does not exist, it reads its whole input with `cat >/dev/null` and exits with 0. When the run file exists and `command -v cstack` finds nothing, it reads its whole input, prints one "ask" answer whose reason says that the guard of the cstack run cannot start because `cstack` is not on the PATH of Claude Code, and exits with 0. Otherwise it runs `exec cstack hook pre-tool-use`, so the exit code and the output of `cstack` pass through. Unit 7 builds it. (2026-12-05, from the user)
- The test of the shell command reads the command from `cstack/skills/resolve-issue/hooks/hooks.json` with `JSON.parse`, never from a copy, and runs it with `/bin/sh -c`. It covers a folder outside git, a repository without a run file, a worktree with a run file, a PATH without `cstack`, and an input of 1 MB written through `spawn`, whose stdin gets an `error` listener that must stay silent. The fake `cstack` on the PATH fails loudly, so a case that starts it by mistake cannot pass. (2026-12-05, accepted by default by the user)
- The README says how to get out when the guard refuses every call. The user removes `<git dir>/cstack/current-run` from their own terminal. As a last resort, `disableAllHooks: true` in a settings file of Claude Code turns every hook off. Unit 8 writes it. (2026-12-05, accepted by default by the user)
- Every case of `cstack/test/hook.test.ts` that expects an answer parses the whole stdout with `JSON.parse`, so a stray line before the JSON fails the case. Units 1 to 5 follow it. (2026-12-05, accepted by default by the user)
- Each log line is written with one `appendFileSync` call, never in several writes, so that two agents that write at the same time never mix their lines. Unit 5 builds it. (2026-12-05, accepted by default by the user)
- The document phase leaves a comment on #147 with this question, word for word: "The run file stays until `cstack next --new`, so the hook keeps running in a worktree whose run is over. Should the end of a run remove the run file?" (2026-12-05, accepted by the user)
- A rule never receives the role. Its `check(call, run)` returns either one answer, or a table with one answer for each known role: `{ byRole: Record<KnownRole, Answer> }`. The function `judge()` picks the row of the role. When the role is unknown and a rule returns a table, `judge()` answers "ask" for that rule. When every row of a table holds the same decision and the same reason, `judge()` uses that answer whatever the role, because the role cannot change it. So the rule "ask when the role is unknown" lives in one function, and a rule is asked about only after it matched the call. TypeScript makes each table cover every known role. Unit 4 builds the table. (2026-12-05, from the plan, after two architecture blueprints)
- The types live in `cstack/src/hook/rule.ts`: `KnownRole = "main session" | "executor" | "implementer" | "plugin helper"`, `Role = KnownRole | "unknown"`, `ToolCall { tool: string; input: Readonly<Record<string, unknown>> }`, `RunContext { cwd: string; gitDir: string; commonDir: string; planFile: string; folder: string }`, `Answer = { decision: "allow" } | { decision: "deny" | "ask"; reason: string }`, `RuleResult = Answer | { byRole: Readonly<Record<KnownRole, Answer>> }`, `Rule { name: string; check(call: ToolCall, run: RunContext): RuleResult }`, and `Verdict = { decision: "allow" } | { decision: "deny" | "ask"; reason: string; rule: string }`. The same file exports `judge(call, role, run, rules): Verdict`, which reads no git and no file. Units 2 and 4 build them. (2026-12-05, from the plan, after two architecture blueprints)
- `cstack/src/hook/rule.ts` carries a `WHY:` comment that names ADR-PVL-D, the decision record `docs/decisions/ADR-PVL-D-the-shape-of-a-hook-rule.md`, which explains the shape of a rule. Unit 2 writes it. (2026-12-05, from the advisor, accepted by default by the user)
- The decision record `docs/decisions/ADR-PVL-D-the-shape-of-a-hook-rule.md` already exists in the worktree and is not committed yet. Its file stays untracked during the build. The document phase sets its status to "accepted" and commits it alone, as a documentation commit. (2026-12-05, from the advisor, accepted by default by the user)
- The document phase adds three notes to the comments on the next tickets. On #147: its trace goes in `cstack/src/commands/hook-pre-tool-use.ts`, next to the log, because a rule only answers. Also on #147: `realpathSync` throws on a file that a `Write` is about to create, and a rule that throws makes the call ask, so a rule that resolves the path of a `Write` must resolve the nearest existing parent folder. On #146: the independent reviewer shares the "plugin helper" row with the other code reviewers, so a rule that must treat it apart needs a new known role. (2026-12-05, from the advisor, accepted by default by the user)
- `cstack/src/hook/rules.ts` holds `export const RULES: Rule[] = []` and nothing else, with a `WHY:` comment next to it. The comment says that the hook stops mistakes, not an agent that hides a command on purpose, and that ADR-PVL-B, which #146 writes, explains this limit. Unit 2 builds it. (2026-12-05, from the plan, after two architecture blueprints)
- `cstack/src/hook/input.ts` exports `readHookInput(bytes)`, which returns the call, the role and the agent, or throws an error whose kind names the failure. It also exports `roleOf(agentType, agentId)`. Units 3 and 4 build them. (2026-12-05, from the plan, after two architecture blueprints)
- `cstack/src/agent-types.ts` holds the strings `resolve-issue:executor`, `resolve-issue:implementer` and `resolve-issue:implementer-escalation`, the prefix `resolve-issue:`, and `IMPLEMENTER_TYPES`. `cstack/src/audit/evaluate.ts` and `cstack/src/commands/audit.ts` import them from there. Unit 4 builds it. (2026-12-05, from the plan, after two architecture blueprints)
- `cstack/src/hook/log.ts` exports `appendHookLog(folder, entry)`. It makes one `appendFileSync` call into `<folder>/hook-log.jsonl` and never creates the folder. Unit 5 builds it. (2026-12-05, from the plan, after two architecture blueprints)
- `cstack/src/audit/hook-log.ts` exports `hookLogLines(folder)`. It returns one line for each line of `hook-log.jsonl`, and an empty list when the file does not exist. Unit 6 builds it. (2026-12-05, from the plan, after two architecture blueprints)
- `cstack/src/commands/hook-pre-tool-use.ts` exports `hookPreToolUse(args, io, { cwd, readInput, rules })`. `cstack/src/cli.ts` passes `process.cwd()`, `() => readStdin(process.stdin, Infinity)` and `RULES`. Tests pass their own `cwd`, `readInput` and `rules`. The modules under `cstack/src/hook/` never import `cstack/src/cli.ts`. Units 1 to 5 build it. (2026-12-05, from the plan, after two architecture blueprints)
- In `cstack/src/run-state.ts`, `currentRunPath`, `readCurrentRun` and `runFolder` get an optional last parameter `folders: GitFolders = gitFolders(cwd)`. No caller changes. The hook calls `gitFolders(cwd)` once and passes the result, so a call during a run starts one `git rev-parse`. No other line of `cstack/src/run-state.ts` changes, because #141 changes this file too. Unit 2 builds it. (2026-12-05, from the plan, after two architecture blueprints)
- The flow of the command is fixed. It parses its arguments with a strict `parseArgs` and no positional argument. On an error, it prints `<the message of parseArgs>. Usage: cstack hook pre-tool-use` on stderr and exits with 2. Everything after that sits in one `try`. It finds the run with one `gitFolders(cwd)` call and `readCurrentRun(cwd, folders)`. Without a run file, it exits with 0 and prints nothing, before it reads stdin. Otherwise it reads the input, maps the role, calls `judge()`, writes the log line of a "deny" or an "ask", and prints the answer as one JSON line. Units 1 to 5 build it. (2026-12-05, from the plan, after two architecture blueprints)
- When several rules answer, `judge()` keeps the strictest answer: "deny" before "ask", and "ask" before "allow". `judge()` catches a rule that throws and counts it as an "ask" of that rule, so a "deny" of another rule still wins. Unit 2 builds the order and unit 3 builds the rule that throws. (2026-12-05, from the plan, after two architecture blueprints)
- The reasons are these sentences, word for word. Every caught failure starts with "The guard of this cstack run failed, so it cannot check this call." and ends with "Look at the problem before you answer.". Between them comes one of these sentences: "Its input is not valid JSON.", "Its input is not an object with a tool name and a tool input.", "It received no input.", "git cannot find the folders of this repository.", "The run file of this worktree does not name a usable plan file.", "Its rule <name> failed.", or "It met an unexpected error.". The reason never repeats an error message of Node, because the JSON error of Node quotes the start of the input. Unit 3 builds them. (2026-12-05, from the plan, after two architecture blueprints)
- When a rule returns a table and the role is unknown, the reason is "cstack cannot tell which agent made this call, so its rule <name> cannot decide. Look at the call before you answer." Unit 4 builds it. (2026-12-05, from the plan, after two architecture blueprints)
- When the log cannot be written, the reason is "The guard of this cstack run cannot write its log, so it asks you instead. Its rule <name> answered "<decision>": <reason of the rule>". Unit 5 builds it. (2026-12-05, from the plan, after two architecture blueprints)
- When `cstack` is missing from the PATH of the hook during a run, the reason of the "ask" that the shell prints is "The guard of this cstack run cannot start, because cstack is not on the PATH of Claude Code. Start Claude Code from a terminal where cstack works, or look at the problem before you answer." Unit 7 builds it. (2026-12-05, from the plan, after two architecture blueprints)
- A failure caught after the run folder is known goes into the log under the rule name `guard`. Its agent is `unknown agent` and its tool is `unknown tool` when the input could not be read. A failure before the run folder is known, such as a git error, writes no log line. Unit 5 builds it. (2026-12-05, from the plan, after two architecture blueprints)
- Each line of `cstack audit` for the hook log reads `hook: <time>, rule <rule>, <decision> on a <tool> call of <agent>: <reason>`. Each field is written as `JSON.stringify` writes it, without its outer quotes, with the characters from U+007F to U+009F escaped too. A line of the log that is not a JSON object with these six string fields gives the line `hook: line <n> of the hook log cannot be read`. The audit prints these lines after all its other lines on stdout. Unit 6 builds it. (2026-12-05, from the plan, after two architecture blueprints)
- Security: the hook input is external text. It is never passed to a shell or a command line. A reason repeats text from the call only through `quote()`, the answer never holds a stack trace or a message of Node, and the audit escapes every field of the log. There is no endpoint, no database and no secret. Units 3 and 6 cover these points. (2026-12-05, from the plan, after two architecture blueprints)

## Architecture

The hook command reads the call, finds the run with one git call, judges the call with a pure function, writes the log, and prints one JSON answer. A rule never receives the role: when its answer depends on the agent, it returns a table with one answer for each known role, and `judge()` asks the user when the role is unknown. The code lives in small modules under `cstack/src/hook/`, so #146 and #147 add rules in `cstack/src/hook/rules.ts` without touching git or files. `hooks.json` holds an inline POSIX shell check, so nothing outside a run can fail. This is the cleaner of the two blueprints in "Architecture options", which I recommend. The shape of a rule is the one decision that the question round did not cover.

## Implementation units

<!-- Phase plan writes the units here. Until then this section holds no unit. Every unit has the heading "### Unit <n>: <name>", numbered 1, 2, 3 with no gap. The heading carries no status, because the status comes from git. The lines of a unit come in this order:
- Files: one or more paths in backticks, separated by ", ". A path is relative to the repository root.
- Test: `<test file>`: <the case>   or   - No test: <reason>
  Write one Test line for each new case, one after the other. All the Test lines of a unit name the same test file, and that file also appears in Files. Never name the same case twice in a unit. A line that starts with two spaces after a Test line continues the case of that line.
  Write a case exactly as the JUnit report names it. For vitest, that is the titles of the describe blocks and the title of the test, joined by " > ".
- Negative criterion <k>: <the case that proves it>
  Write one line for each negative criterion that the unit covers, right after the Test lines. <k> is the number of the criterion in "Negative criteria". The case is one of the cases of the Test lines of this unit. A unit with a No test line has none of these lines.
- Minimum code:
- Refactor:
- Commit message: on one line only
- Depends on: unit numbers separated by ", ", or the word none
- Design specification: optional, for user-interface units only
- Blocked: <reason>, optional, written by the executor
- Worktree: <path, with ~/ in place of the home folder>, optional, written by older versions of cstack when a unit ran in a child worktree, never by a person
Free notes come after these lines.
Each unit commit carries the trailer "Cstack-Unit: <n>" in the final paragraph of its message, together with any other trailer such as Co-Authored-By. git does not read a trailer outside the final paragraph. A commit with two Cstack-Unit lines counts for both units. -->

### Unit 1: Answer nothing outside a run
- Files: `cstack/src/commands/hook-pre-tool-use.ts`, `cstack/src/manifest.ts`, `cstack/src/cli.ts`, `cstack/test/manifest.test.ts`, `cstack/test/hook.test.ts`
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > outside a run > exits with 0 and prints nothing in a repository without a run file
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > outside a run > does not read its input
- Minimum code: Add the entry `cstack hook pre-tool-use` to `COMMANDS`, with the summary "Answer Claude Code before a tool call during a run.", no flag, the exit codes 0 ("The command answered, or there is no run and nothing to answer.") and 2 (the common usage text), the file `hook-pre-tool-use.ts`, the ticket 145 and `built: true`. Add the `hook` group to `HANDLERS` through `dispatchSubcommand`. Write `hookPreToolUse(args, io, { cwd, readInput, rules })`, which checks its arguments as the Decisions say and exits with 0 and no output when `readCurrentRun(cwd)` finds no run file. Change the count of `cstack/test/manifest.test.ts` from nineteen to twenty, in its title and its number. The test imports `cstack/src/commands/hook-pre-tool-use.ts` with a dynamic `import()` inside each case. The second case passes a `readInput` that throws, and checks both the exit code 0 and the empty output.
- Refactor: none.
- Commit message: feat(cli): add cstack hook pre-tool-use, which answers nothing outside a run
- Depends on: none

### Unit 2: Give the answer of the rules during a run
- Files: `cstack/src/hook/rule.ts`, `cstack/src/hook/rules.ts`, `cstack/src/hook/input.ts`, `cstack/src/run-state.ts`, `cstack/src/commands/hook-pre-tool-use.ts`, `cstack/src/cli.ts`, `cstack/test/hook.test.ts`
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > during a run > gives the deny answer with the reason of a rule that denies
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > during a run > gives the ask answer with the reason of a rule that asks
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > during a run > prints nothing and exits with 0 when every rule allows
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > during a run > gives the deny answer when one rule denies and another asks
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > during a run > gives the reason of the first rule when two rules deny
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > during a run > passes the tool name, the tool input and the run context to each rule
- Minimum code: Write the types and `judge()` of `cstack/src/hook/rule.ts` for plain answers, with its `WHY:` comment that names ADR-PVL-D, `RULES = []` with its `WHY:` comment, and the part of `readHookInput()` that reads a valid input. Add the optional `folders` parameter to `currentRunPath`, `readCurrentRun` and `runFolder`. Print the answer as the Decisions say. `cli.ts` passes `RULES` and `() => readStdin(process.stdin)` for now. The tests make the run with `makeRepo()` and `writeCurrentRun()`, and create the run folder. Each case runs `JSON.parse` on the whole stdout.
- Refactor: none.
- Commit message: feat(cli): give the deny or ask answer of the hook rules during a run
- Depends on: 1

### Unit 3: Ask the user when the hook fails
- Files: `cstack/src/commands/hook-pre-tool-use.ts`, `cstack/src/hook/rule.ts`, `cstack/src/hook/input.ts`, `cstack/src/commands/report-submit.ts`, `cstack/src/cli.ts`, `cstack/test/hook.test.ts`
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > a failure > asks with a reason when the input is not valid JSON
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > a failure > asks when the input is not an object with a tool name and a tool input
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > a failure > asks when it received no input
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > a failure > asks when reading the input fails
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > a failure > asks with the name of the rule when a rule throws
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > a failure > keeps the deny of another rule when a rule throws
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > a failure > asks when git cannot find the folders of the repository
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > a failure > asks when the run file does not name a usable plan file
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > a failure > never ends with a silent allow after a failure
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > a failure > reads an input larger than 65,536 bytes in full
- Negative criterion 1: cstack hook pre-tool-use > a failure > asks with a reason when the input is not valid JSON
- Negative criterion 3: cstack hook pre-tool-use > a failure > never ends with a silent allow after a failure
- Minimum code: Wrap everything after the argument check in one `try`, and turn each caught failure into an "ask" with the sentences of the Decisions. Make `judge()` catch a rule that throws. Give `readStdin()` a `limit` parameter whose default stays `MAX_BYTES`, and make `cli.ts` pass `Infinity`. The case for git runs the command in a folder outside any git repository. The case "never ends with a silent allow after a failure" runs every failure of this unit in turn, and checks for each one that the exit code is 0 and that stdout is one JSON object whose `permissionDecision` is "ask". The large input case passes `() => readStdin(Readable.from(<seventy chunks of 1,000 bytes>), Infinity)` and a rule that denies with the length of the content it received. The input comes in many chunks, because the reader of today keeps a whole chunk before it stops, so one big chunk would pass before the code exists.
- Refactor: none.
- Commit message: feat(cli): ask the user when the hook command fails during a run
- Depends on: 2

### Unit 4: Map the agent type to a role
- Files: `cstack/src/agent-types.ts`, `cstack/src/hook/input.ts`, `cstack/src/hook/rule.ts`, `cstack/src/audit/evaluate.ts`, `cstack/src/commands/audit.ts`, `cstack/src/commands/hook-pre-tool-use.ts`, `cstack/test/hook.test.ts`
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the role of the agent > uses the main session answer when neither agent_type nor agent_id is present
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the role of the agent > uses the executor answer for resolve-issue:executor
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the role of the agent > uses the implementer answer for the implementer and the escalation implementer
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the role of the agent > uses the plugin helper answer for another resolve-issue agent
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the role of the agent > asks when agent_type is missing and agent_id is present
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the role of the agent > asks when agent_type is not known
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the role of the agent > uses the answer of a table whose rows all agree when the role is unknown
- Minimum code: Create `cstack/src/agent-types.ts` and make the audit import the names from it, with no copy left in `cstack/src/audit/evaluate.ts`. Write `roleOf()`, add `byRole` to `RuleResult`, and make `judge()` pick the row or ask with the sentence of the Decisions. Each table case gives a different reason to each row, so the case sees which row was picked.
- Refactor: none.
- Commit message: feat(cli): give each hook rule the answer for the role of the agent, and ask when the role is unknown
- Depends on: 2

### Unit 5: Log each deny and each ask in the run folder
- Files: `cstack/src/hook/log.ts`, `cstack/src/commands/hook-pre-tool-use.ts`, `cstack/test/hook.test.ts`
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the log > adds one line to the log for each deny and each ask
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the log > writes the time, the agent, the tool, the rule, the decision and the reason
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the log > writes no line for a call that every rule allows
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the log > logs a failure under the rule guard
- Test: `cstack/test/hook.test.ts`: cstack hook pre-tool-use > the log > asks and repeats the reason of the rule when the log cannot be written
- Minimum code: Write `appendHookLog()` and call it before the answer is printed, for a "deny", an "ask" and a failure caught after the run folder is known. The case "writes no line for a call that every rule allows" runs a call that a rule denies, then a call that every rule allows, and checks that the log holds exactly the line of the first call. The case of the log that cannot be written points the run file at a plan whose run folder does not exist.
- Refactor: none.
- Commit message: feat(cli): log each deny and each ask of the hook in the run folder
- Depends on: 3, 4

### Unit 6: Print the hook log in cstack audit
- Files: `cstack/src/audit/hook-log.ts`, `cstack/src/commands/audit.ts`, `cstack/test/audit.test.ts`
- Test: `cstack/test/audit.test.ts`: cstack audit, the hook log > prints one line for each line of the hook log, and exits with 0
- Test: `cstack/test/audit.test.ts`: cstack audit, the hook log > prints the hook lines while the build phase is not over
- Test: `cstack/test/audit.test.ts`: cstack audit, the hook log > escapes a control character of the hook log
- Test: `cstack/test/audit.test.ts`: cstack audit, the hook log > prints a line for a line of the hook log that cannot be read
- Minimum code: Write `hookLogLines()` and make `audit()` print its lines after all its other lines on stdout, whatever phases are over. The cases write `hook-log.jsonl` into `<common git dir>/cstack/runs/audit/` of the fixture that `setup()` builds, as the block "cstack audit, the check of the whole test file" does.
- Refactor: none.
- Commit message: feat(cli): print the deny and ask lines of the hook in cstack audit
- Depends on: 5

### Unit 7: Ship the hook in the plugin
- Files: `cstack/skills/resolve-issue/hooks/hooks.json`, `cstack/test/hooks-json.test.ts`, `cstack/test/skills-package.test.ts`, `cstack/test/pack.test.ts`
- Test: `cstack/test/hooks-json.test.ts`: the hook of the plugin > declares one PreToolUse command hook on Bash, Edit and Write with onFailure block and a timeout of 30 seconds
- Test: `cstack/test/hooks-json.test.ts`: the hook of the plugin > exits with 0 outside a git repository without starting cstack
- Test: `cstack/test/hooks-json.test.ts`: the hook of the plugin > exits with 0 in a repository without a run file without starting cstack
- Test: `cstack/test/hooks-json.test.ts`: the hook of the plugin > starts cstack in a worktree with a run file and passes its output and exit code through
- Test: `cstack/test/hooks-json.test.ts`: the hook of the plugin > answers ask when cstack is missing from the PATH during a run
- Test: `cstack/test/hooks-json.test.ts`: the hook of the plugin > reads an input of 1 MB outside a run without breaking the pipe
- Negative criterion 2: the hook of the plugin > exits with 0 in a repository without a run file without starting cstack
- Minimum code: Write `hooks.json` as the Decisions say, with a top-level `"hooks"` key. Add `hooks/hooks.json` to the expected files of `cstack/test/skills-package.test.ts`, and `skills/resolve-issue/hooks/hooks.json` to the list of `cstack/test/pack.test.ts`. The test reads the command from the shipped file with `JSON.parse` and runs it with `/bin/sh -c`, as the Decisions say. Its PATH is a temporary folder that holds links to `git` and `cat`, plus the fake `cstack` when the case needs one. The fake `cstack` that must not start prints a marker and exits with 1. The worktree of the run is made with `git worktree add` inside the temporary repository.
- Refactor: none.
- Commit message: feat(cli): ship the PreToolUse hook in the plugin of resolve-issue
- Depends on: none

### Unit 8: Describe the hook in the README
- Files: `README.md`
- No test: this unit changes prose only.
- Minimum code: Change "nineteen commands" to "twenty commands". Add an item for `cstack hook pre-tool-use` to the list of commands. In the install section, add a short paragraph as the Decisions say: the plugin ships a hook, what it does outside a run and during a run, what happens when it fails, the minimum version of Claude Code for `onFailure: "block"`, and how to get out when the guard refuses every call.
- Refactor: none.
- Commit message: docs: describe cstack hook pre-tool-use and the hook that the plugin ships
- Depends on: 6, 7

## Documentation duties

- README: applies, written to `README.md` by unit 8.
- Manifest of the commands: applies, written to `cstack/src/manifest.ts` by unit 1.
- Specification page: applies, written to `docs/projects/protect-the-verification-loop.md` in the document phase. It records that a call with neither `agent_type` nor `agent_id` is the main session, and that a missing `cstack` asks the user instead of blocking.
- ADR-PVL-D: applies, written to `docs/decisions/ADR-PVL-D-the-shape-of-a-hook-rule.md` and committed in the document phase. The `WHY:` comment of unit 2 in `cstack/src/hook/rule.ts` names it. ADR-PVL-B is written by #146, and the `WHY:` comment of `cstack/src/hook/rules.ts` points to it.
- Comment on the ticket #145: applies, written in the document phase.
- Comments on the dependent tickets #146 and #147: applies, written in the document phase. The comment on #147 carries the question about the run file that stays after a run.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: an absent agent_type in the main session
During a run, does a call without `agent_type` and without `agent_id` come from the main session? My recommendation is yes. Then the role is "main session" only when both fields are absent. A call with an `agent_id` but no `agent_type`, or with a value of `agent_type` that is not known, keeps an unknown role, and a rule that needs the role asks the user (decision 4 of the epic). The spike saw both fields absent only in the main session, and every sub-agent call carried an `agent_id`. Without this, every Bash, Edit and Write call of the main session would ask the user during a run once #146 adds its rules.
- For: the user
- Answer: yes. A call with neither `agent_type` nor `agent_id` comes from the main session. Any other call without a known `agent_type` keeps an unknown role. From the user, on 2026-12-05.

### Question 2: the shape of hooks.json
Can `hooks.json` hold the shell check inline, instead of a command that starts with `${CLAUDE_PLUGIN_ROOT}`? My recommendation is yes, with no script file in the plugin. The hook runs before every Bash, Edit and Write call of every session of the account. With `onFailure: "block"`, a script file that is missing or lost its executable bit would refuse all those calls on the whole machine, outside any run. The inline command is `d=$(git rev-parse --git-dir 2>/dev/null) && [ -f "$d/cstack/current-run" ] || exit 0; exec cstack hook pre-tool-use`. Only the shell can fail before the run check, and Claude Code runs it with `sh -c` on macOS. The same entry sets the matcher `Bash|Edit|Write`, `"onFailure": "block"` and `"timeout": 30`. The timeout is in seconds, and the default is 600. Starting `cstack` takes about 0.3 seconds, so 30 seconds leaves room on a busy machine. A hung `cstack` would hold the call for at most 30 seconds, then Claude Code refuses it.
- For: the user
- Answer: yes, with two additions. Outside a run, the shell reads its whole input and drops it before it exits, with `cat >/dev/null`. When `cstack` is not on the PATH of the hook, the shell prints an "ask" answer whose reason says so, and exits with 0. The matcher is `Bash|Edit|Write`, with `"onFailure": "block"` and `"timeout": 30`. From the user, on 2026-12-05.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- The command of the hook in `hooks.json` is an inline shell command, and it does not start with `${CLAUDE_PLUGIN_ROOT}` as scope step 2 of the ticket says. The plugin ships no script file for it. Blocking question: 2
- When `cstack` is missing from the PATH of the hook during a run, the shell command answers "ask" with a reason, instead of the refusal of `onFailure: "block"` that scope step 2 of the ticket and AC8 of US-3 describe for a missing program. Blocking question: 2
- A call with neither `agent_type` nor `agent_id` is the main session. So a rule that needs the role asks the user when `agent_type` is missing only if `agent_id` is present, and the acceptance case for a missing `agent_type` gives the call an `agent_id`. Blocking question: 1

## Review log

### Impact notes

- `readStdin()` gained a `limit` argument with the old default, so `cstack report submit` keeps its limit. Its only other caller is `cstack/src/cli.ts`.
- `runFolder`, `currentRunPath` and `readCurrentRun` gained an optional last `folders` parameter. All other callers (`plan/locate.ts`, `next.ts`, `run-progress.ts`, `unit-*`, `publish.ts`, `reports.ts`, `audit.ts`) pass no value and keep their behaviour.
- `IMPLEMENTER_TYPES` moved to `cstack/src/agent-types.ts`. `cstack/src/audit/evaluate.ts` and `cstack/src/commands/audit.ts` import it. `cstack/test/audit.test.ts` passes.
- `cstack audit` now prints hook lines after all other stdout lines. They carry no verdict.
- The new manifest entry is covered by `cstack/test/manifest.test.ts`, `cstack/test/cli.test.ts` and `cstack/test/manifest-implemented.test.ts`.

### Reviewer findings

- Simplicity and conventions: `agentName()` in `cstack/src/hook/log.ts` parsed the input a second time and repeated the role condition. Fixed: `readHookInput` now returns the agent name, and `agentName()` is gone.
- Security: `escape()` in `cstack/src/audit/hook-log.ts` let bidirectional controls and U+2028 and U+2029 through. Fixed: they are escaped now.
- Security: the hook judges the run from the current folder of Claude Code, so a call from a nested repository is outside the guard. Follow-up for #146 and #147, whose rules should judge the target of the call.
- Security: a git failure in the shell check counts as "no run", and a "deny" becomes an "ask" when the log cannot be written. Both are by design (Decisions). Follow-up: note them in ADR-PVL-B.
- Correctness: on three rare paths the Node command exits before it reads stdin, so a large `Write` input could give EPIPE. Fails closed, so declined for now. Follow-up.
- Declined as optional: inline `ask()`, share the escape code with `quote()`, import order in `cli.ts`.
- Tests: `npm run typecheck` and `npm test` pass in `cstack/` after the fixes. One run showed a single timeout under load, and the rerun was green.

Independent review: four fixes, all committed on the branch.
- The `WHY:` comment in `cstack/src/hook/rules.ts` now says the hook stops mistakes, not an agent that hides a command, and points to ADR-PVL-B.
- The `WHY:` line in `cstack/src/hook/rule.ts` now names ADR-PVL-D on the same line, so `cstack audit` counts it.
- A new test case checks that `cli.ts` passes `Infinity` to `readStdin` for the hook.
- The README paragraph on `cstack audit` now describes the hook lines.
- Judgment calls for the pull request: `judge()` treats an unknown decision as "allow", and only types prevent it (#146 can add a runtime check). The command in `hooks.json` does not start with `${CLAUDE_PLUGIN_ROOT}` and asks when `cstack` is missing, as blocking question 2 decided.
- After these fixes, `npm run typecheck` and `npm test` pass (113 files, 2063 cases).

## Briefing

### What you should know about what was built

The ticket is done. `cstack hook pre-tool-use` exists, the plugin ships `hooks/hooks.json`, and the list of rules ships empty, as planned. It does what the ticket asked, with the three changes you approved: an inline shell command, an "ask" when `cstack` is missing from the PATH, and the main session read as "neither `agent_type` nor `agent_id`". The full suite passed after the review, and I ran the 59 cases of the hook, of `hooks.json` and of the manifest again myself.

**What you need to do.**

**Try the hook once in a real Claude Code session before the next release.** Nobody has seen it run inside Claude Code, because this work was not allowed to open a real session. Every proof comes from tests that fake the hook input. Once `cstack skills install` puts it in place, it runs before every Bash, Edit and Write call of all your sessions, so a mistake in its shape would show up everywhere at once. I suggest a copy of the plugin loaded with `--plugin-dir` in a throwaway repository, in auto mode, as the spike (#139) did. Check that `claude plugin details resolve-issue` lists one hook, that a Bash call outside a run changes nothing, and that a Bash call with a `current-run` file still goes through.

**What to watch.**

- In a worktree whose run is over, each Bash, Edit and Write call still starts `cstack`, about 0.3 seconds each. The run file stays until `cstack next --new`, and the question is now on the ticket that checks the trace of the hook (#147).
- A timeout, a crash of Node or a missing `node` refuses the call without asking you. On a Claude Code older than 2.1.295, the documentation says such a failure lets the call through instead. The README gives the way out.
- When the branch is updated, the ticket that shares the temporary patch (#141) also touches the imports of `cstack/src/commands/audit.ts`, `cstack/src/manifest.ts` and the README. Expect small, mechanical conflicts. The count of twenty commands stays right, because #141 adds no command.

**What changed since the plan.**

The review found two limits and kept them. The hook judges the run from the current folder of Claude Code, so a call aimed at a nested repository escapes it. A "deny" also becomes an "ask" when the log cannot be written. Both went to the ticket that adds the git rules (#146), for its decision record.

#### Details

The build follows the eight units of the plan. The command is `cstack/src/commands/hook-pre-tool-use.ts`, the rule shape and `judge()` are in `cstack/src/hook/rule.ts`, the input and the role are in `cstack/src/hook/input.ts`, the log is `cstack/src/hook/log.ts`, the audit lines are `cstack/src/audit/hook-log.ts`, and the shipped hook is `cstack/skills/resolve-issue/hooks/hooks.json`. The review log says that `npm run typecheck` and `npm test` passed after the independent review, with 113 files and 2,063 cases. On 2026-12-05 I ran `npx vitest run test/hook.test.ts test/hooks-json.test.ts test/manifest.test.ts` in `cstack/`, and its 59 cases passed. I did not run the full suite again.

The real-session check is an action for the user, and it is non-blocking for the pull request. The brief of the run forbids starting a real Claude Code session without the user's consent (Decisions, the line that says "Prove the hook with tests that pass their own hook input"), so `cstack/test/hooks-json.test.ts` runs the shipped command with `/bin/sh -c` and `cstack/test/hook.test.ts` passes its own input. The spike proved that Claude Code loads `hooks/hooks.json` from the skills folder and what an "ask" does, but its throwaway hook was not this command. Three things are therefore untested in Claude Code itself: that it accepts a command string with newlines in `hooks.json` (line 9 of that file), that `onFailure` and `timeout` are read as written, and that the real hook input matches the fields that `readHookInput()` expects. The spike's way to test without touching the installed plugin is a scratch copy loaded with `--plugin-dir`, or `claude plugin details` with a scratch `CLAUDE_CONFIG_DIR` (`docs/plans/2026-12-03-139-test-what-claude-code-does-with-the-hooks-of-a-plugin.md`, line 123). With an empty list of rules, the only visible results are "nothing changes" and the "ask" for a missing `cstack`. I rejected asking for this test before the merge, because the merge alone changes no session: the hook goes live only at the next `cstack skills install`. If nobody does it, the first real run of the hook happens in every session of the account at once, and the README paragraph at line 53 is the way out.

The run file that outlives its run is the open question from before the plan, and it now sits on #147. I checked that the last comment on #147 holds it word for word. Until #147 decides, each Bash, Edit and Write call of a finished run's worktree starts `cstack` for about 0.3 seconds, and the empty list of rules allows it.

The failures that refuse without asking are by design (Decisions, the line on `onFailure: "block"`). A timeout of 30 seconds, a crash of Node, and a missing `node` while `cstack` is found all end in a refusal that the user never sees as a prompt. The spike quotes the documentation: any failure other than exit code 2 lets the call through unless the hook sets `onFailure: "block"`, which needs v2.1.295 or later (`docs/plans/2026-12-03-139-test-what-claude-code-does-with-the-hooks-of-a-plugin.md`, line 38). So on an older Claude Code, an uncaught failure fails open. The README states the minimum version (`README.md`, line 51), and nothing checks it. The review also declined one small case: on three paths the command returns before it reads stdin (`cstack/src/commands/hook-pre-tool-use.ts`, lines 33, 38 and 42, before `deps.readInput()` at line 44). A `Write` input larger than the pipe buffer could then give a broken pipe. Two of these paths need a run file that git or `cstack` cannot use, and the third needs the run file to disappear between the shell check and `cstack`. Whether Claude Code counts a broken pipe as a failure is unknown. If it does, the call is refused instead of asked, which still fails closed.

The overlap with #141 is a merge task, not a decision. Its branch `gambitl/shared-temporary-patch` changes `cstack/src/manifest.ts` and `README.md` and does not change `cstack/test/manifest.test.ts`, so the count of twenty commands (`README.md`, line 69) stays right. The details written after the plan was drafted already named the import lines of `cstack/src/commands/audit.ts` as the likely conflict. This branch changed them in its import of `IMPLEMENTER_TYPES` from `cstack/src/agent-types.ts` and its import of `hookLogLines`.

The two limits that the security review kept are both reported in the last comment on #146, which I read. The hook decides whether a run is going on from the current folder of Claude Code (Decisions, the line that says "The command uses its own working folder"), so a call whose own target is another repository is outside the guard. When the log cannot be written, the rule's "deny" becomes an "ask" (Decisions, the line on the log that cannot be written). Smaller differences from the plan: the shell check uses `[ -e ... ]` instead of `[ -f ... ]` (`cstack/skills/resolve-issue/hooks/hooks.json`, line 9), so a folder named `current-run` reaches `cstack`, which answers "ask" through its "unexpected error" path. `RULES` is `readonly Rule[]` (`cstack/src/hook/rules.ts`, line 6). `readHookInput()` returns the agent name, so the log no longer parses the input twice. A case checks that `cli.ts` passes `Infinity` to `readStdin()` (`cstack/test/hook.test.ts`, line 263). The pull request also lists one judgment call that is not on #146: `judge()` treats a decision it does not know as "allow", and only the TypeScript types prevent it.

The earlier questions are all resolved. Blocking question 1 is built in `roleOf()` (`cstack/src/hook/input.ts`, line 33), which gives "main session" only when both fields are absent. Blocking question 2 is built in `hooks.json` with the drain of stdin and the "ask" for a missing `cstack`, and `cstack/test/hooks-json.test.ts` reads the shipped file (line 7) instead of a copy. The way out is in the README (line 53). Each log line is one `appendFileSync` call (`cstack/src/hook/log.ts`, line 15). The table whose rows all agree is handled in `pickRow()` (`cstack/src/hook/rule.ts`, line 57). ADR-PVL-D is accepted (`docs/decisions/ADR-PVL-D-the-shape-of-a-hook-rule.md`, line 3) and committed alone.

One new question is non-blocking, for whoever takes #146, in English: "A rule reason that repeats part of a command goes through `quote()`, which keeps its first 60 characters. That text is written to `hook-log.jsonl`, printed by `cstack audit`, and can end up in a public retrospective. Should the rules of #146 leave the command text out of their reasons, or should the hook log mask it?" The block "Questions you may not be asking" raised this point in its details, but it did not reach the comment on #146. This ticket ships no rule, so nothing leaks today, and the work stays complete whatever the answer.

I checked data model lock-in, scale, operations and cost, UX edge cases and reversibility, and found nothing new: the log is an internal file, the hook adds no service and no bill, and removing `hooks/hooks.json` undoes the whole hook.

## Non-blocking questions

- For whoever takes #147: "The run file stays until `cstack next --new`, so the hook keeps running in a worktree whose run is over. Should the end of a run remove the run file?"
- For whoever takes #146: "A rule reason that repeats part of a command goes through `quote()`, which keeps its first 60 characters. That text is written to `hook-log.jsonl`, printed by `cstack audit`, and can end up in a public retrospective. Should the rules of #146 leave the command text out of their reasons, or should the hook log mask it?"

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): add cstack hook pre-tool-use and ship it with the plugin

````markdown
## What this adds

This pull request adds the command `cstack hook pre-tool-use` and ships it in the plugin as `hooks/hooks.json`. It ships no rule yet. #146 and #147 add theirs.

Outside a run, the hook does nothing. A short shell command checks whether `<git dir>/cstack/current-run` exists. When it does not, the shell exits at once and never starts `cstack`. During a run, `cstack` reads the call, asks each rule, and prints one answer. It prints nothing when every rule allows the call, so the normal permission check of Claude Code still runs. Each "deny" and each "ask" is also written to `hook-log.jsonl` in the run folder, and `cstack audit` prints those lines.

When the guard itself fails during a run, it asks the user. This covers bad JSON, a git error, a bad run file, a rule that throws, a rule that gives an answer that `cstack` does not know, and a log that cannot be written. It never lets a call through in silence.

## Key decisions

- A rule never receives the role of the agent. It returns one answer, or a table with one answer for each known role. The function `judge()` asks the user when the role is unknown. ADR-PVL-D explains why.
- A call with neither `agent_type` nor `agent_id` is the main session.
- The command in `hooks.json` is inline shell, so the plugin has no script file that could be lost. This differs from the ticket, which asked for a command that starts with `${CLAUDE_PLUGIN_ROOT}`.
- When `cstack` is not on the PATH during a run, the shell answers "ask" with a reason. The ticket described a refusal by `onFailure: "block"` here.

## Files touched

- New command: `cstack/src/commands/hook-pre-tool-use.ts`, with its code in `cstack/src/hook/` and `cstack/src/agent-types.ts`, and its entry in `cstack/src/manifest.ts` and `cstack/src/cli.ts`.
- Plugin: `cstack/skills/resolve-issue/hooks/hooks.json`.
- Audit: `cstack/src/audit/hook-log.ts` and `cstack/src/commands/audit.ts`.
- Small changes: `readStdin()` takes a limit, and the run folder functions in `cstack/src/run-state.ts` take an optional git folders argument.
- Prose: `README.md`, `docs/decisions/ADR-PVL-D-the-shape-of-a-hook-rule.md` and the specification page.
- Plan file: `docs/plans/2026-12-05-145-add-the-hook-command-and-ship-it-with-the-plugin.md`.

## Review

The independent review made four fixes. It completed the `WHY:` comment about the limit of the hook, put the record name on the `WHY:` line of `rule.ts`, added a test that the hook reads more than 65,536 bytes through the real entry, and described the audit lines in the README. It raised two judgment calls. The first was that `judge()` let a call through when a rule gave a decision other than "allow", "deny" or "ask", because only the types prevented it. A later commit fixed it. `judge()` now checks each answer at run time. An unknown decision, or a "deny" or an "ask" without a reason, becomes an "ask" whose reason names the rule. The second is that the hook command does not start with `${CLAUDE_PLUGIN_ROOT}`, as decided above.

Follow-ups left for later. The hook judges the run from the current folder, so a call from a nested repository is outside the guard. A "deny" becomes an "ask" when the log cannot be written. On three rare paths the command exits before it reads stdin, so a very large `Write` input could cause a broken pipe.

The hook was also tried in one real Claude Code session, version 2.1.337, in auto mode. The session ran in a throwaway git repository. It loaded the plugin of this branch with `--plugin-dir`, and it reached the `cstack` of this branch through a small wrapper on its PATH. The `/hooks` menu listed the `PreToolUse` hook of the plugin on `Bash|Edit|Write`. Outside a run, `echo` ran with no prompt, and the wrapper showed that `cstack` never started. During a run with no rule, `echo` also ran with no prompt, and the wrapper showed one call to `cstack hook pre-tool-use`. During a run with `cstack` missing from the PATH, Claude Code showed the prompt "Hook PreToolUse:Bash requires confirmation" with the reason of the guard. After the answer "No", the screen said "Did not run 1 call".

## Open questions, not needed for this pull request

This pull request can be merged without these answers.

- For whoever takes #147: "The run file stays until `cstack next --new`, so the hook keeps running in a worktree whose run is over. Should the end of a run remove the run file?"
- For whoever takes #146: "A rule reason that repeats part of a command goes through `quote()`, which keeps its first 60 characters. That text is written to `hook-log.jsonl`, printed by `cstack audit`, and can end up in a public retrospective. Should the rules of #146 leave the command text out of their reasons, or should the hook log mask it?"

Fixes #145
````

## Documentation

- Comment on #145: https://github.com/gambitl/claude-code-stack/issues/145, posted 2026-12-05.
- Comment on #146: https://github.com/gambitl/claude-code-stack/issues/146, with the way to add rules and the two limits for ADR-PVL-B.
- Comment on #147: https://github.com/gambitl/claude-code-stack/issues/147, with the place of the trace, the `realpathSync` note and the question about the run file.
- ADR-PVL-D: `docs/decisions/ADR-PVL-D-the-shape-of-a-hook-rule.md`, set to accepted and committed.
- Specification page: `docs/projects/protect-the-verification-loop.md`, with the main session decision and the missing `cstack` decision.
- README: `README.md`, written by unit 8 and the independent review.

## Executor notes

- The Read tool refused the plan file above the line of `## History`, as it holds over 25,000 tokens, so I read it with `allow_large`.
- The implementer of unit 3 wrote the source before the tests, caught it, moved the source aside, and ran `cstack unit red` before it put the source back.
- `cstack unit green` warned for unit 7 that the test file changed after the red run. The implementer had fixed a helper (`join` to `resolve` for an absolute git dir).
- The implementer of unit 5 did not change `cstack/src/hook/input.ts`, which is outside its Files line, and added `agentName()` in `log.ts`. A review fix removed it later.
- One full `npm test` run showed one five-second timeout under load, and the rerun passed.
- The independent reviewer found that the `WHY:` line of `rule.ts` did not name ADR-PVL-D on the same line, which `cstack audit` needs. The `plan` guide does not say that.

## Hand-off log

- 2026-12-05: Moved #145 to "in progress" with `cstack tracker move`. Built units 1 to 8 with fresh implementers, ran the four reviewers and the independent review, rebased onto main (docs only), wrote the ticket and dependent comments, and drafted the pull request. Returned a done report.
- 2026-12-05, after the pull request opened: the user asked for two more changes. `judge()` now asks when a rule gives an answer that `cstack` does not know, with three new test cases. The hook was tried in one real Claude Code session in auto mode, with the plugin of this branch loaded by `--plugin-dir`, and its three cases passed. The pull request body says both.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

**Does a call with neither `agent_type` nor `agent_id` come from the main session?** The spike saw both fields absent only in the main session, and every sub-agent call carried an `agent_id`. If we read an absent value as unknown, every Bash, Edit and Write call of the main session will ask you during a run, once the ticket that adds the git rules (#146) lands. I recommend yes, but only when both fields are absent, because any other call without a known `agent_type` then stays unknown and asks.

**Can `hooks.json` hold the run check inline, with two additions?** The hook runs before every Bash, Edit and Write call of every session on the machine, so a missing script file would refuse all of them, even outside a run. I agree with the inline command of question 2, and I would add two things. First, outside a run, the shell reads and drops its input before it exits. Otherwise a large `Write` breaks the pipe that Claude Code writes into, and nobody knows whether Claude Code counts that as a failed hook. Second, when `cstack` is not on the PATH that Claude Code gives its hooks, the shell answers "ask" with that reason, instead of a silent block. That happens when Claude Code starts without the Homebrew folder on its PATH. The ticket chose "block" for a missing program only because nothing could catch it, and the shell can.

**I will do this unless you say no.**

- The test of `hooks.json` reads the command from the shipped file and runs it with `/bin/sh`. It covers a folder outside git, a repository without a run, a worktree with a run, a missing `cstack`, and a 1 MB input.
- The README says how to get out when the guard refuses every call: remove `<git dir>/cstack/current-run` from your own terminal.

**I checked it myself.**

A shell that exits without reading a 1 MB input gives the writer an `EPIPE` error, and with `cat >/dev/null` first the error goes away at the same cost, about 70 ms.

**Questions for other people that can wait.**

For whoever takes the ticket that checks the trace of the hook (#147): "The run file stays until `cstack next --new`, so the hook keeps running in a worktree whose run is over. Should the end of a run remove the run file?"

**Good to know.**

- The command must print exactly one JSON object on stdout. With anything else, Claude Code cannot read the decision and the call goes through the normal permission flow, so the tests parse the whole output.
- The reviewers run at the same time, so each log line is written with one append call, and two lines never mix.

#### Details

The agent type of the main session is a blocking question, and only the user can answer it, because a real Claude Code session is the only test and this run may not start one. I keep the draft recommendation. The spike found that the main session's hook input has neither field (`docs/projects/protect-the-verification-loop.md`, line 233: "and it has no `agent_id` and no `agent_type`"), and that a sub-agent call carries its own `agent_id` (same file, line 225). I rejected two other readings. Reading an absent value as unknown makes every main-session call ask once #146 ships rules that need the role. Reading an absent `agent_type` alone as the main session is weaker. If a future Claude Code stopped sending `agent_type` for sub-agents, they would pass as the main session. A session started with `claude --agent` carries an `agent_type` without an `agent_id`, and it is mapped by its value like any other. If nobody decides, the role stays unknown, and decision 4 of the epic makes the main session ask at every call during a run.

The shape of `hooks.json` is a blocking question for the user, and it already changes scope step 2 of the ticket. I agree with the inline command, and I propose two additions to it. The first addition drains stdin outside a run: `d=$(git rev-parse --git-dir 2>/dev/null) && [ -f "$d/cstack/current-run" ] || { cat >/dev/null; exit 0; }`. I tested it with Node. A `sh -c` that exits without reading a 1 MB hook input made the writer's stdin emit `EPIPE`, in three runs out of three. The drained version never did. Both took about 70 ms. Edit inputs are usually far below the 64 KB pipe buffer, but a `Write` of a large file is not. Whether Claude Code treats a broken pipe as a hook failure is unknown, and with `onFailure: "block"` that would refuse large writes in every session of the machine. The second addition asks the user when `cstack` is missing. It goes before `exec cstack hook pre-tool-use`: `command -v cstack >/dev/null 2>&1 || { cat >/dev/null; printf '%s\n' '<the ask answer>'; exit 0; }`. Its reason says that the guard of the cstack run cannot start because `cstack` is not on the PATH of Claude Code, and that the user should start Claude Code from a terminal where `cstack` works. The Bash tool of Claude Code loads the user's shell profile, but a hook gets the environment of the Claude Code process, so `cstack` can work in Bash and still be missing in the hook. A shell with only the system folders on its PATH does not find a `cstack` installed by Homebrew. The spike found that a missing program refuses the call with no prompt (`docs/projects/protect-the-verification-loop.md`, line 235), and the model then sees only "failed; blocking because onFailure is \"block\"". AC8 of US-3 chose "block" for a missing program only because the command cannot catch it, and the maintainer's rule is that a broken guard calls the user. If the user accepts, the line of question 2 in "Changes to what the ticket fixes" should also say that a missing `cstack` asks instead of blocking. A missing `node`, with `cstack` found, still exits 127 and blocks. I accept that, because both come from the same package manager. I rejected a refusal with exit code 2 and a message on stderr, because the agent reads it and the user is never called. If nobody decides, the draft command ships, large writes outside a run carry an untested risk, and a missing `cstack` blocks every call of a run with no reason that the user sees.

The test of the shell command is non-blocking. It should read the command from `cstack/skills/resolve-issue/hooks/hooks.json` with `JSON.parse`, never from a copy, and run it with `/bin/sh -c`. That is dash on a Linux runner and bash in POSIX mode on macOS, so the command must stay plain POSIX. The fake `cstack` on the PATH fails loudly, so a case that starts it by mistake cannot pass. The cases are a folder outside git, a repository without a run file, a worktree with a run file, a PATH without `cstack`, and a 1 MB input. The large input is written through `spawn`, and an `error` listener on its stdin must stay silent. If nobody does this, the only part of the hook that runs in every session is tested with a copy of its text.

The way out is non-blocking. When the guard refuses every call, because of a crash, a timeout or a missing program, the agent cannot remove the run file itself, since its own Bash calls are refused. The README should say in two sentences that the user removes `<git dir>/cstack/current-run` from their own terminal, and that `disableAllHooks: true` in a settings file turns every hook off as a last resort (`docs/projects/protect-the-verification-loop.md`, line 239). If nobody writes it, a user stuck in a run has to find this alone.

The run file that outlives its run is non-blocking, and it is a question for whoever takes #147. I keep the draft recommendation. `clearCurrentRun()` is called only by `cstack next --new` (`cstack/src/commands/next.ts`, line 128). The question for the comment on #147, in English, is: "The run file stays until `cstack next --new`, so the hook keeps running in a worktree whose run is over. Should the end of a run remove the run file?" If nobody answers, the rules of #146 keep applying in a worktree whose run is over, at about 0.3 seconds for each Bash, Edit and Write call.

The output on stdout is non-blocking, and the plan already says that nothing else goes to stdout. The hooks documentation says that Claude Code reads the JSON answer only when the whole stdout is valid JSON and the exit code is 0. Otherwise it treats stdout as plain text, so a stray line before the JSON silently turns a "deny" or an "ask" into the normal permission flow. In auto mode that usually lets the call through. So every case of `hook.test.ts` that expects an answer should run `JSON.parse` on the whole stdout. The warning that #141 adds goes to stderr, which is harmless with exit code 0.

The log written by several agents at once is non-blocking. The review phase starts several reviewers together, and each of their Bash calls can add a line to `hook-log.jsonl`. One `appendFileSync` call per line, which opens the file with `O_APPEND`, keeps lines of a few hundred bytes whole on a local disk. Building the line in several writes could mix two lines. Two notes for #146 follow, and they change nothing here. First, any exit code 2 from `cstack` reaches Claude Code as a deliberate refusal, so an older `cstack` without the `hook` command refuses every call of a run with its usage text. Second, `quote()` keeps the first 60 characters of a value (`cstack/src/settings.ts`, line 112). A reason that repeats a command can therefore carry a token into the log, into the output of `cstack audit`, and from there into a public retrospective.

I checked data model lock-in, recurring cost and scale, and found nothing. The log is a new internal file in the run folder and is easy to change later. The hook adds no service and no bill. The cost of about 0.3 seconds per call during a run was accepted upstream.

#### Added after the plan was drafted

**I will do this unless you say no.**

- When every row of a role table holds the same answer, `judge()` uses that answer, even when the role is unknown. Otherwise a rule that returns a table for every call would make each call of an agent outside the plugin ask you. That is the natural way to write the commit rule of #146. Unit 4 gets one more case for it.
- I wrote ADR-PVL-D, "The shape of a hook rule", as "proposed", in `docs/decisions/ADR-PVL-D-the-shape-of-a-hook-rule.md`. It records the shapes that the two blueprints weighed and why the table won, because #146 and #147 build on it. The documentation duties should then say that this ticket writes a decision record, and the document phase commits it. The comment on #147 should also say that its trace goes in the command, next to the log, because a rule only answers.

**Good to know.**

- The draft plan of #141 changes no line of `cstack/src/run-state.ts`, so the `folders` parameter is safe to keep. Both tickets really touch `cstack/src/commands/audit.ts`, its test, `cstack/src/commands/report-submit.ts`, `cstack/src/manifest.ts` and the README. Expect small conflicts there at the branch update, mostly in the imports of `audit.ts`.

##### Details

The table whose rows all agree is non-blocking. The plan makes `judge()` ask whenever the role is unknown and a rule returns a table (Decisions of this plan, the line on the shape of a rule). Any `agent_type` outside the plugin has an unknown role (Decisions, the line on the five roles), so a built-in agent that the main conversation starts during a run is a real case, not a rare one. Scope step 3 of #146 says "Deny `git add` and `git commit` for `resolve-issue:implementer` and `resolve-issue:implementer-escalation`. Allow them for the executor, the independent reviewer and the main session." The easy way to write that rule is a table built for every Bash call, with the implementer row set by whether the command is a commit. With the plan as drafted, every Bash call of an unknown agent would then ask the user. The fix is one comparison in `judge()`: when the four rows hold the same decision and the same reason, it uses that answer for any role. This does not reopen decision 4 of the epic, because nothing is guessed when the role cannot change the answer. I rejected using the strictest row for an unknown role, because that is a guess, which decision 4 forbids. I rejected relying only on the discipline of rule authors, because nothing checks it and a mistake shows up as prompts in real sessions. The new case is "cstack hook pre-tool-use > the role of the agent > uses the answer of a table whose rows all agree when the role is unknown". If nobody decides, the plan ships as drafted, and the author of #146 must remember to return a table only for the calls the rule matched.

The decision record is non-blocking. The shape of a rule is a credible trade-off. One blueprint under "Architecture options" proposed a function that waits for the role, and the other proposed a table. Both rejected a fixed flag and a pair of functions. Two later tickets build on the chosen shape, so I wrote it down as ADR-PVL-D with the status "proposed". The letters A to C are taken by #143, #146 and #144 ("Decisions already taken upstream", the paragraph on ADR candidates), and no file or ticket uses ADR-PVL-D. The file is new and not committed. The line "Decision record: does not apply" of "Documentation duties" is now out of date, and I did not change it because this step may change only this block. The document phase should commit the record as a documentation commit, separate from the code, and turn it to "accepted" if the plan is approved with this shape. The record also carries three notes for the comments on #146 and #147. First, the trace of #147 (its scope step 3) is a side effect, so it belongs in `cstack/src/commands/hook-pre-tool-use.ts` next to `appendHookLog()`, not in a rule. Second, scope step 1 of #147 resolves symbolic links. `realpathSync` throws on a file that a `Write` is about to create, and a rule that throws makes the call ask, so that rule must resolve the nearest existing parent folder. Third, the independent reviewer shares the "plugin helper" row with the code reviewers, so a rule that must treat it apart needs a new known role. If nobody decides, the record stays proposed and uncommitted, and #146 learns the shape from the code alone.

The overlap with #141 is non-blocking. The draft plan of #141 lives on its branch `gambitl/shared-temporary-patch` and is not pushed yet, so it may still change. As drafted, none of its ten units lists `cstack/src/run-state.ts` in its files. Its unit 8 changes `cstack/src/commands/audit.ts` and `cstack/test/audit.test.ts`. Its unit 9 changes `cstack/src/commands/report-submit.ts`. Two of its units change `cstack/src/manifest.ts`, and its unit 10 changes `README.md`. Its list of commands that print the marker warning does not include the hook, so it adds no work and no output to the hook. In this branch, unit 4 and unit 6 both add imports to `cstack/src/commands/audit.ts` (lines 1 to 18 today). #141 adds the import of `warnForMarkers` in the same lines, so expect a small mechanical conflict there. In `cstack/src/commands/report-submit.ts`, unit 3 changes `readStdin()` (lines 13 to 23), and #141 adds a call inside `reportSubmit()` further down, so git should merge them without a conflict. The `folders` parameter of this plan defaults to `gitFolders(cwd)` (`cstack/src/run-state.ts`, line 80), so no caller changes. It saves two `git rev-parse` calls of about 12 ms each during a run ("Architecture options"). I rejected dropping it to avoid a conflict that the draft of #141 does not have.

I checked security, data model lock-in, scale, operations and cost, and reversibility for the shape of a rule, and found nothing new: the shape is an internal type that adds no input path, no bill and no stored format.

### Open questions and answers

1. Blocking question 1. Recommended answer: yes, when both `agent_type` and `agent_id` are absent. The user answered yes on 2026-12-05.
2. Blocking question 2. Recommended answer: an inline shell command, the matcher `Bash|Edit|Write`, `onFailure: "block"` and a timeout of 30 seconds. I checked the documentation of Claude Code on 2026-12-05 (https://code.claude.com/docs/en/hooks.md). A matcher made only of letters, digits and `|` is a list of exact tool names. The timeout is in seconds, with 600 by default. A command hook runs with `sh -c` on macOS, in the current folder of Claude Code. Exit code 0 with no output lets the call continue through the normal permission flow. The user answered yes on 2026-12-05, with the two additions of the advisor: drain stdin outside a run, and ask when `cstack` is missing from the PATH.
3. Non-blocking: the run file stays after the last phase, because only `cstack next --new` removes it. So the hook keeps starting `cstack` at each Bash, Edit and Write call of a worktree whose run is over, until the next run or `cstack next --new`. This ticket ships no rule, so today that costs about 0.3 seconds per call and nothing more. Once #146 adds its rules, they keep applying in that worktree. Recommended answer: keep the definition of the ticket here, and leave a comment on #147, which already changes the start of the build, so that it decides whether the end of a run removes the run file. Open, not needed for this ticket. The user saw the question for #147 word for word and accepted it on 2026-12-05.
4. Non-blocking, from the advisor: the test of `hooks.json` runs the shipped command with `/bin/sh` on five cases. Accepted by default on 2026-12-05.
5. Non-blocking, from the advisor: the README says how to get out when the guard refuses every call. Accepted by default on 2026-12-05.
6. Non-blocking, from the advisor: the tests parse the whole stdout, and each log line is one append call. Accepted by default on 2026-12-05.
7. The negative criteria: the user did not change them on 2026-12-05.

### Architecture options

Two blueprints were written on 2026-12-05.

The first one aimed at the smallest change with maximum reuse. Its rule returns an answer, or a function that waits for the role: `check(call, run): Decision | ((role: KnownRole) => Decision)`. The command calls that function only with a known role, and asks otherwise. It keeps `cstack/src/run-state.ts` unchanged, at the cost of a second `git rev-parse` when it writes the log. It puts the role mapping inside the command file, and writes the log and the audit lines in one module.

The second one aimed at the cleanest structure, and I recommend it. Its rule returns an answer, or a table with one answer for each known role, and a pure `judge()` picks the row or asks. TypeScript makes each table cover every role, so a new role later makes every rule that must decide for it stop compiling. A `default:` branch inside a function, as in the first blueprint, could quietly cover a new role. It splits the code into small modules under `cstack/src/hook/`, so #146 and #147 add rules without touching git or files. It adds an optional `folders` parameter to three functions of `cstack/src/run-state.ts`, so a call during a run starts one `git rev-parse`.

Both blueprints rejected a static `needsRole` flag, which would ask at every call of an unknown agent, even `ls`, and a pair of functions that would parse the command twice. Both measured the start cost: Node alone takes about 0.14 seconds, loading every command adds about 0.04 seconds, and one `git rev-parse` takes about 12 milliseconds.
