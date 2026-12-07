# Plan: #162 — C1-2: Add a script that runs the wording checks of this repository on a draft

Format: cstack-plan/2
Written by: cstack 0.4.1
Date: 2026-12-05
Ticket: https://github.com/gambitl/claude-code-stack/issues/162
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/run-lessons-into-checks.md`), ADRs in `docs/decisions/`
Branch: gambitl/wording-check-script
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-07T06:45:04+01:00
Ready for review at: 2026-12-07T07:04:25+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Give the agent that writes a plan in this repository a way to test its exact sentences against the rules of the test suite, before the user approves the plan.

- **What the title means**: Some tests of this repository read the words of every guide, every agent prompt or every plan, and refuse some of them. This ticket calls them the wording checks. A draft is a text that is not in its final file yet, such as a sentence that a plan fixes word for word. The script runs the wording checks on such a draft.
- **Why we are doing it**: In the runs of #103 and #107, the approved plan fixed a sentence that a wording check refused. The problem showed only when the code was built, so the run had to go back. The runs of #31, #91 and #93 fell into the same trap. The tool `cstack` cannot run these checks, because they belong to this repository.
- **For the user**: A plan that you approve no longer carries a sentence that the tests will refuse later.

**Goal.** This ticket adds a script that runs four wording checks of the test suite on a draft file, and makes `CLAUDE.md` name it.

### Where things are today (read first)

* **The scan of command mentions**: `cstack/test/manifest.test.ts` exports `extractMentions()` (line 18). It finds each mention of a `cstack` command in a text, and `matchMention()` from `cstack/src/manifest.ts` checks it against the list of commands. The case "passes on the real skills and guides" (line 72) runs it on every guide and skill.
* **The values that the settings own**: `cstack/test/guides/settings-applied.test.ts` lists the owned phrases in `OWNED` (line 10), such as "in English". `scan()` (line 35) reports every owned phrase, and every "rebase" without "integration", with its file.
* **The rule against starting Orca workers**: `cstack/test/guides/helpers-are-sub-agents.test.ts` → `orcaWorkerSentences()` (line 38) finds a sentence that tells Claude to start an Orca worker. Only the independent review guide may have one (line 62).
* **The names of a sample home folder**: `cstack/test/helpers/fixtures-public.ts` exports `findHomePaths()` (line 11) and `findPrivateText()` (line 21). `cstack/test/fixtures-public.test.ts` uses them on `docs/plans/` and `docs/retros/`, where a sample home folder may only use the name `user`, `someone` or `runner`.
* **The paragraph of `CLAUDE.md`**: section "Commands", the paragraph that starts "Some tests read the words of every guide and agent prompt" (line 28). It names `manifest.test.ts`, `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts`, `skill-size.test.ts` and `e2e/chain.ts`. The digest of 2026-12-04 added it as proposal 10, until this script exists.
* **The package**: `"files"` in `cstack/package.json` (lines 6 to 10) ships only `dist`, `skills` and `guides`, so a file under `cstack/test/` or `cstack/scripts/` never ships.
* **The specification**: US-6 in `docs/projects/run-lessons-into-checks.md`, success measure 3, and open question 3 of its section 9.

### Scope

1. Move the logic of each of the four checks into a module under `cstack/test/helpers/`, if it is not there already. Each check takes a text and the place where the text will go, and returns its problems with their lines.
2. Make the four test files call these modules, so that the tests and the script share one copy of each check.
3. Add a script that takes the path of a draft file and the path where the text will go. The place decides which checks apply. For example, the rule of sample names applies only under `docs/plans/` and `docs/retros/`. The script runs every check that applies, prints each problem with its line, and exits with a code other than 0 when it finds one.
4. Choose how the script runs without a build step, and write the command in the script's header comment.
5. In `CLAUDE.md`, rewrite the paragraph of proposal 10. It names the script and gives its command. It still names `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover.
6. Commit the change of `CLAUDE.md` on its own, as `CLAUDE.md` asks for documentation.

### Acceptance (TDD)

* A test of the script: write first a draft that names an owned value, such as "in English", for a place under `cstack/guides/`. Run the script on it, and check that it exits with a code other than 0 and names the line. See it fail, then pass.
* The same test: a draft with a sample home folder under another name fails for a place under `docs/plans/`, and passes for a place under `cstack/guides/`.
* The same test: a clean draft exits with 0.
* `manifest.test.ts`, `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts` and `fixtures-public.test.ts` pass, with the same cases as before.
* Negative: a draft that tells Claude to start an Orca worker is refused for any place except the independent review guide.
* `npm test` and `npm run typecheck` pass in `cstack/`.

**Size: M** · Blocked by: none · Feeds: none

### Decisions already taken upstream

The parent project is epic #160, "Turn run lessons into checks" (https://github.com/gambitl/claude-code-stack/issues/160). Its specification is `docs/projects/run-lessons-into-checks.md`. Section 9 of the specification holds these decisions, taken on 2026-12-05.

1. The nine tickets of the digest form this new epic, apart from epic #137.
2. Epic #137 goes first. A ticket of this project that changes a file that an open ticket of #137 also changes waits for that ticket. This holds even for a ticket that changes one line, such as US-1 or US-3.
3. US-5 waits for #148, so that #148 measures only the guards of epic #137.
4. US-6 belongs to this project, although it serves only this repository.
5. US-9 refuses only a hash that can be reached neither from `HEAD` nor from the target branch.
6. The guide text of US-4 is two sentences at most.
7. Each ticket that ends a temporary text of the digest removes it in the same change. (The epic adds: US-6 makes the paragraph of proposal 10 in `CLAUDE.md` name the script.)
8. US-8 checks one pattern only. A pattern reads the subject of a commit, not its files, so a `docs:` commit that changes code still passes. The pattern of this repository requires a scope for every type except `docs` and `chore`. This covers the runs of #90, #100 and #118.
9. When version 3 of the plan format ships, `cstack` does what #98 did for version 1. It refuses a plan of version 2 for a run, and it names the version that reads it. `cstack audit` and `cstack measure` still read a plan of version 2. Runs in progress finish before the upgrade.
10. The command of US-7 runs the test suite itself. The prompt of the reviewer gives that call a time limit longer than the suite, so that the reviewer cannot end its turn while the tests run in the background.
11. The message of each new done check says what to write in the plan file to fix it. Each ticket that adds a done check updates the simulated runs of `cstack/test/e2e/`.
12. A `cstack` command keeps a waiting comment in the run folder, and `cstack publish` posts it once the checks are green. An agent cannot write there itself, because the hook of #147 refuses every write of an agent into `.git/cstack/`.
13. A change to `README.md` does not make a ticket wait for another one. Each ticket changes a different paragraph of it, and the update-branch phase merges them.
14. Inside this project, the tickets that change the same file also wait for each other. This applies to the list of phases and to `cstack/src/commands/publish.ts`, but not to the separate entries of `cstack/src/manifest.ts`.
15. A refused commit subject of US-8 stops the run with a needs-decision report, because only the user may rewrite the history of a run.

Open question 3 of the specification applies to this ticket, with its default: "Which wording checks does the script run (US-6)? By default, it runs the four checks that the digest names. `CLAUDE.md` then names the script, and it still names `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover."

The specification names three ADR candidates, ADR-RLC-A, ADR-RLC-B and ADR-RLC-C. None of them concerns this ticket, and none exists yet: #169, #166 and #168 create them.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. A test of the script: write first a draft that names an owned value, such as "in English", for a place under `cstack/guides/`. Run the script on it, and check that it exits with a code other than 0 and names the line. See it fail, then pass.
2. The same test: a draft with a sample home folder under another name fails for a place under `docs/plans/`, and passes for a place under `cstack/guides/`.
3. Negative: a draft that tells Claude to start an Orca worker is refused for any place except the independent review guide.

## Dependencies

clear

## Code mapping

Every line number that the ticket quotes still matches `main` at `08c01e2`, after #140, #141, #142 and #145 merged. The checks are described below as they are on `main`.

**The scan of command mentions.** `cstack/test/manifest.test.ts` exports `extractMentions(content, file)` (line 18), which returns each `cstack <word>` found in inline code and in fenced blocks, with its line. It keeps the state of a fenced block from line to line, so it needs the whole text from its start. It also exports `scan(folders, base)` (line 52), which reads every file under the folders and checks each mention with `matchMention()` from `cstack/src/manifest.ts` (line 296). A failure reads `<file>:<line>: cstack <text> (<reason>)`. The case "passes on the real skills and guides" (line 72) scans every file under `cstack/skills/` and `cstack/guides/`, of any extension. `cstack/src/manifest.ts` has no import, so `matchMention()` can run without a build. Since #145, `COMMANDS` holds twenty built entries, including `cstack hook pre-tool-use`. The same test file also holds `scanSteps()` (line 188), which checks the blocks of mandatory steps. It is not one of the four checks of this ticket.

**The values that the settings own.** `cstack/test/guides/settings-applied.test.ts` holds the list `OWNED` (line 10) and exports `scan(folders, base, skip)` (line 35). It works on the whole file, not on lines. A file fails when it holds an owned phrase anywhere, matched without regard to case. It also fails when it holds a word that starts with `rebas` and nowhere holds `` `integration` `` or "integration setting". A failure reads `<file>: "<phrase>" belongs to the settings file` or `<file>: "rebase" without the integration setting`, with no line. The real case (line 59) scans only `cstack/guides/resolve-issue/` and `cstack/skills/resolve-issue/`, and skips any path inside the package that holds a `templates` folder or ends with `settled-decisions.md`. Commit `cb8ffab` fixed that skip: it once matched the absolute path, so a checkout inside a folder named `templates` skipped every file. The skip must stay on the path inside the package.

**The rule against starting Orca workers.** `cstack/test/guides/helpers-are-sub-agents.test.ts` has a private `orcaWorkerSentences(file)` (line 38). It reads the file from disk, splits it into sentences at `.`, `!` or `?` followed by white space, and keeps each sentence that names an Orca worker with a verb of starting, or that holds `worker-start`. It returns the line where each sentence starts. The case at line 62 runs it on every `.md` file under `cstack/guides/` and `cstack/skills/`, except `guides/resolve-issue/independent-review.md` (line 10). The case at line 71 checks that the review guide still has such a sentence. The same file also checks, with `places()` (line 25), that no guide, skill or prompt names `cstack helper`, `cstack unit collect`, `cstack wave`, `cstack report check` or `--child-worktree` (line 55). The ticket does not name that check. A `WHY:` comment (line 5) gives the reason for both checks.

**The names of a sample home folder.** `cstack/test/helpers/fixtures-public.ts` already lives in the helpers folder. `findHomePaths(text)` (line 11) returns each path under `/Users/` or `/home/` whose name is not `user`, `someone` or `runner`, without its line. `findPrivateText(text)` (line 21) also reports emails and URL hosts that are not reserved. `cstack/test/fixtures-public.test.ts` applies `findHomePaths()` to every file of `docs/plans/` and `docs/retros/` (line 72), and `findPrivateText()` to every file of `cstack/test/fixtures/` and `cstack/test/e2e/` (line 83). The ticket names only the first rule. Neither function reads a private list.

**How a TypeScript file runs without a build.** The Node version that `engines.node` in `cstack/package.json` asks for runs a `.ts` file and strips its types. Node does not map an import of `./x.js` to `./x.ts`. I tried it on 2026-12-05 in a scratch folder: `node a.ts`, where `a.ts` imports `./b.js` and only `b.ts` exists, fails with `ERR_MODULE_NOT_FOUND`. The tests and `cstack/src/` import with `.js`, as `"module": "nodenext"` in `cstack/tsconfig.json` asks. A resolve hook registered with `registerHooks()` from `node:module`, followed by a dynamic `import()`, loaded the same files in the same trial. `cstack/scripts/record-orca.ts` is the only script of the package today. It imports from `dist/`, so it needs a build, and `cstack/tsconfig.json` does not type-check `cstack/scripts/`, because its `include` is `["src", "test"]`. Vitest collects only files named `*.test.ts`, so a helper or a script under `cstack/test/` that has another name is type-checked but never run as a test.

**What ships.** `"files"` in `cstack/package.json` (lines 6 to 10) lists `dist`, `skills` and `guides`. `tsconfig.build.json` compiles only `src`. So nothing under `cstack/test/` or `cstack/scripts/` ships.

**The paragraph of `CLAUDE.md`.** Line 28 lists `manifest.test.ts`, `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts`, `skill-size.test.ts` and `e2e/chain.ts`, and asks to run these tests on a new sentence before a plan fixes its words. Line 16, in the public text rule, names `fixtures-public.test.ts` for the sample names.

**Patterns to follow.** A module under `cstack/test/helpers/` exports plain functions with a short doc comment, as `fixtures-public.ts` does. A test that imports a module that does not exist yet loads it with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does (line 5). A test that runs a command uses a temporary folder outside the repository.

**Risks.**
- The settings check and the Orca worker check work on whole files today. A draft is often only a part of its final file, such as one sentence. Reading the draft alone can report a `rebase` that the final file covers with the word `integration` elsewhere, and it can miss a sentence that the draft only completes. The plan must say how the script reads a draft for each check.
- Today only the settings check reports no line. Giving it lines must not change which files fail.
- `cstack/test/fixtures-public.test.ts` runs `findPrivateText()` on every file under `cstack/test/fixtures/` and `cstack/test/e2e/`. So a committed draft with a home folder under a name other than the three sample names makes that test fail. The test of the script must write such a draft in a temporary folder at run time, or keep it inside the test file.
- The four test files hold 42 fixed cases today, and `fixtures-public.test.ts` adds one case per file of `docs/plans/`, `docs/retros/`, `cstack/test/fixtures/` and `cstack/test/e2e/`. A JUnit report of the four files on `main` gave 344 cases, all passing. Their fixed names must stay the same after the move.
- `cstack/test/manifest.test.ts` changes often, together with `cstack/src/manifest.ts`, `cstack/src/cli.ts` and `cstack/test/cli.test.ts`, as each new command adds an entry. Any ticket that adds a command later conflicts with a move inside this file, and the update-branch phase resolves it. Ticket #161 changes none of these four files.

**Governing decisions.** Decision 4 of the specification keeps this ticket in the epic, although it serves only this repository. Decision 7 asks this ticket to make the paragraph of proposal 10 in `CLAUDE.md` name the script. Open question 3 of the specification sets the four checks by default, and keeps `skill-size.test.ts` and `e2e/chain.ts` named in `CLAUDE.md`. The plan of #21, on 2026-11-18, kept test helpers inside their test file. This ticket asks to move four checks into modules, so it changes that habit for these checks only. No ADR covers the test helpers.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- `extractMentions()` keeps the state of a fenced block from one line to the next. Source: `cstack/test/manifest.test.ts`, line 20: "let fence: { char: string; length: number } | undefined;"
- The real case of the mention scan reads every file under `cstack/skills/` and `cstack/guides/`. Source: `cstack/test/manifest.test.ts`, line 73: "expect(scan([join(root, "skills"), join(root, "guides")], root)).toEqual([]);"
- `matchMention()` takes the text after `cstack ` and checks it against `COMMANDS`. Source: `cstack/src/manifest.ts`, line 296: "export function matchMention(text: string, entries: CommandEntry[] = COMMANDS): MentionMatch {"
- The settings check looks for each owned phrase in the whole text, without regard to case, and reports it once per file. Source: `cstack/test/guides/settings-applied.test.ts`, line 42: "if (lower.includes(phrase.toLowerCase())) failures.push(`${name}: "${phrase}" belongs to the settings file`);"
- The settings check refuses a word that starts with `rebas` only when the whole file never names the `integration` setting. Source: `cstack/test/guides/settings-applied.test.ts`, line 44: "if (/\brebas\w*/i.test(text) && !/`integration`|\bintegration setting\b/i.test(text)) {"
- The real case of the settings check skips a `templates` folder and `settled-decisions.md`, by the path inside the package. Source: `cstack/test/guides/settings-applied.test.ts`, line 63: "return parts.includes("templates") || parts.at(-1) === "settled-decisions.md";"
- The real case of the settings check reads only the `resolve-issue` folders of the guides and the skills. Source: `cstack/test/guides/settings-applied.test.ts`, line 66: "join(root, "guides", "resolve-issue"),"
- The guide of the update-branch phase names the `integration` setting on line 8. Source: `cstack/guides/resolve-issue/update-branch.md`, line 8: "The `integration` setting says how."
- The guide of the update-branch phase has a sentence that says "rebase" without naming the setting. Source: `cstack/guides/resolve-issue/update-branch.md`, line 18: "Nothing is pushed yet, so a rebase needs no forced update of a remote branch."
- The Orca worker rule reads every `.md` file under `cstack/guides/` and `cstack/skills/`. Source: `cstack/test/guides/helpers-are-sub-agents.test.ts`, line 22: "const files = [...markdownFiles(join(ROOT, "guides")), ...markdownFiles(join(ROOT, "skills"))].sort();"
- The Orca worker rule spares only the independent review guide. Source: `cstack/test/guides/helpers-are-sub-agents.test.ts`, line 10: "const REVIEW_GUIDE = "guides/resolve-issue/independent-review.md";"
- The Orca worker rule cuts the text into sentences at a full stop, an exclamation mark or a question mark followed by white space. Source: `cstack/test/guides/helpers-are-sub-agents.test.ts`, line 42: "for (const sentence of text.split(/(?<=[.!?])\s+/)) {"
- `orcaWorkerSentences()` reads its file from disk by name, so it cannot take a draft text today. Source: `cstack/test/guides/helpers-are-sub-agents.test.ts`, line 39: "const text = read(file);"
- A sample home path never spans a line, because the pattern stops at white space. Source: `cstack/test/helpers/fixtures-public.ts`, line 13: "const rule = /\/(?:Users|home)\/([A-Za-z0-9_](?:[A-Za-z0-9._-]*[A-Za-z0-9_-])?)(?:\/[^\s"'<>]*)?/g;"
- The rule of sample names applies to the committed plans and retrospectives. Source: `cstack/test/fixtures-public.test.ts`, line 73: "for (const folder of ["docs/plans", "docs/retros"]) {"
- Every file under `cstack/test/fixtures/` and `cstack/test/e2e/` must hold no home path, email or private host. Source: `cstack/test/fixtures-public.test.ts`, line 8: "const roots = [join(import.meta.dirname, "fixtures"), join(import.meta.dirname, "e2e")];"
- The type check covers `cstack/src/` and `cstack/test/`, and not `cstack/scripts/`. Source: `cstack/tsconfig.json`, line 11: ""include": ["src", "test"]"
- The package ships `dist`, `skills` and `guides` only. Source: `cstack/package.json`, line 7: ""dist","
- The only script of the package imports from `dist/`, so it needs a build. Source: `cstack/scripts/record-orca.ts`, line 3: "import { recordOrca } from "../dist/orca/record.js";"
- The mention scan already imports a type with the `type` keyword, which Node needs when it strips types. Source: `cstack/test/manifest.test.ts`, line 6: "import { COMMANDS, type CommandEntry, commandWords, EXIT, matchMention, unbuiltRefusal } from "../src/manifest.js";"
- The test of the settings values computes its root as the package folder. Source: `cstack/test/guides/settings-applied.test.ts`, line 7: "const root = join(here, "..", "..");"
- `cstack` treats every file under a folder named `test` as a test file. Source: `cstack/src/unit-files.ts`, line 15: "return parts.some((p) => TEST_FOLDERS.has(p)) || TEST_NAME.test(name);"
- `cstack unit break` refuses a patch to a test file. Source: `cstack/src/unit-break.ts`, line 43: "else if (isTestFile(path, testFile)) lines.push(`  ${path} is a test file.`);"
- The paragraph of `CLAUDE.md` that this ticket rewrites lists the tests that read the words of the guides. Source: `CLAUDE.md`, line 28: "Some tests read the words of every guide and agent prompt, so a change of wording can break them."

## Decisions

- This ticket serves only this repository. Keep the change to the test helpers, the script, the four test files that the ticket names, and `CLAUDE.md`. Do not change the guides or the agent prompts of the skill, because they serve every repository and this script serves only this one. (2026-12-05, from the brief of the run)
- Read the current files, not only the line numbers of the ticket. The ticket was written before #140, #141, #142 and #145 merged on 2026-12-05. #145 added the command `cstack hook pre-tool-use`, so `cstack/src/manifest.ts` and the mentions that `manifest.test.ts` accepts have changed. Check each line that the ticket quotes against `main` before planning. (2026-12-05, from the brief of the run)
- The script never ships. `"files"` in `cstack/package.json` ships only `dist`, `skills` and `guides`. Never change `"files"` or the version. If a check reads a private list, the script never prints its entries, in the same way as `scripts/private_names.py`. (2026-12-05, from the brief of the run)
- Keep every case of the four test files. `manifest.test.ts`, `guides/settings-applied.test.ts`, `guides/helpers-are-sub-agents.test.ts` and `fixtures-public.test.ts` pass with the same cases as before. Moving their logic into modules must not remove or weaken a case. (2026-12-05, from the brief of the run)
- Commit `CLAUDE.md` on its own, with a `docs:` message. Code and test commits use the scope of their layer label, for example `feat(tests): ...`. (2026-12-05, from the brief of the run)
- Ticket #161 of the same epic may run at the same time in another worktree. It changes `cstack/src/commands/audit.ts`, `cstack/src/measure/sessions.ts`, their tests and `README.md`. Change only what this ticket needs. When another ticket merges first, the `update-branch` phase brings its changes into this branch. (2026-12-05, from the brief of the run)
- Do not change the version in `cstack/package.json`. Do not change `.cstack/settings.json`. (2026-12-05, from the brief of the run)
- The installed `cstack` is 0.4.1, and the plan must work with it. Never write a `- Changes test:` line in the plan, because 0.4.1 refuses it. The hook of #145 is not installed, so no hook guards this run. (2026-12-05, from the brief of the run)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-05, from the brief of the run)
- Every helper starts as a Claude Code sub-agent, and the units run one after the other. Never start an Orca worker for a helper. Nobody runs `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. The main conversation may run `orca orchestration check` to read the coordinator's messages, and it reports to the coordinator, for example with `worker_done`. The only exception the guides allow is an independent review by an agent other than Claude, and only when the settings ask for it. (2026-12-05, from the brief of the run)
- The quality guards are part of `cstack`. `cstack unit red` checks each named test case, `cstack unit break` proves each negative criterion, and `cstack next --done plan` checks the facts of the plan. Do not apply them by hand on top. Follow the guides. (2026-12-05, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change `~/.claude/skills/`. Work around it, tell the user in the chat at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it in the chat. (2026-12-05, from the brief of the run)
- The retrospective names each step of the guides that was unclear or that did not match what `cstack` did. (2026-12-05, from the brief of the run)
- A test case that checks that something is absent also checks something that is present, in the same case. Otherwise the case cannot fail first. (2026-12-05, from the brief of the run)
- In vitest, a test file that imports a module that does not exist yet fails as a whole, so no single case fails first. Import a new module with a dynamic `import()` inside each case, as `cstack/test/guide-steps.test.ts` does. (2026-12-05, from the brief of the run)
- Never use `git commit -a` for a fix. (2026-12-05, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-05, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-05, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. `cstack audit` reads the text of each command, so it cannot tie a call with a variable to the plan. (2026-12-05, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. (2026-12-05, from the brief of the run)
- Run `cstack audit` and `cstack measure` with a home folder of their own. Create a temporary folder outside the repository, with a `.claude/projects` folder inside it. Copy into it only the session folder of this worktree from `~/.claude/projects/`, whose name is the path of the worktree with each character that is not a letter or a digit replaced by `-`. Run `cstack audit <plan file> --home <temporary folder>`, and the same option for `cstack measure`. Remove the temporary folder after the retrospective, and say in the retrospective that the run used it. (2026-12-05, from the brief of the run)
- Every stop of the skill goes to the user in the chat: the blocked-ticket stop, the question round, the approval gate of the plan and the questions after the build. Never answer them yourself, and never send them to the coordinator. Wait for the user's explicit approval at the gate. A French "oui", "ok" or "go" counts as approval. Use the coordinator's `ask` only for coordination, for example for a decision about another ticket. (2026-12-05, from the brief of the run)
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
- The script lives at `cstack/scripts/check-wording.ts`, not under `cstack/test/`. The installed `cstack` 0.4.1 treats every file under a folder named `test` as a test file, and `cstack unit break` refuses a patch to a test file. Each negative criterion needs a break of a code file of its unit, so the code that a break changes must live outside `cstack/test/`. The script runs with `node cstack/scripts/check-wording.ts <draft> <place>` from the repository root, and its header comment gives that command, says why it registers a resolve hook, and says that it never ships. It registers a resolve hook with `registerHooks()` of `node:module`, which maps a relative `.js` import of a `.ts` file to the `.ts` file when that file exists. It then loads the four check modules with a dynamic `import()`. It needs no build and no new package. `npm run typecheck` does not cover it, because `cstack/tsconfig.json` includes only `src` and `test`, so it stays small: the arguments, the hook, the list of checks, reading the two files, printing and the exit code. The logic of every check lives in the modules under `cstack/test/helpers/`, which the type check covers, and the test of the script runs it on every `npm test`. (2026-12-05, assumption not asked, changed at the plan because of the limit of `cstack unit break`)
- The script runs exactly four checks: the scan of command mentions, the values that the settings own, the rule against starting Orca workers, and the names of a sample home folder. It does not run the list of names that `helpers-are-sub-agents.test.ts` refuses with `places()`, the check of `findPrivateText()` on the fixtures, `skill-size.test.ts` or `e2e/chain.ts`. (2026-12-05, from open question 3 of the specification)
- The logic of each check lives in one module under `cstack/test/helpers/`. `fixtures-public.ts` stays where it is and keeps `findHomePaths()` and `findPrivateText()`. Each check takes the draft text and the place, and returns each problem with the line of the draft where it is. (2026-12-05, from the ticket)
- The script applies each check to the same places as its test. The mention scan applies to every file under `cstack/skills/` and `cstack/guides/`. The settings check applies under `cstack/guides/resolve-issue/` and `cstack/skills/resolve-issue/`, except a path inside the package that holds a `templates` folder or ends with `settled-decisions.md`. The Orca worker rule applies to the `.md` files under `cstack/guides/` and `cstack/skills/`, except `cstack/guides/resolve-issue/independent-review.md`. The rule of sample names applies under `docs/plans/` and `docs/retros/`. Each module holds the rule of its places, and the real-file case of its test chooses its files with that same rule. Units 1, 3, 4 and 5 build one rule each. (2026-12-05, the user's answer to blocking question 1 for the Orca worker rule, assumption not asked for the other places)
- The place is a path from the repository root. The script resolves it from the current folder like any other path, then reads it relative to the repository root. The place itself does not need to exist, because a draft may be for a new file. When the folder of the place does not exist, the script names the place, says that the place is a path from the repository root, and exits with 2. A bad draft must never pass in silence. (2026-12-07, from the user)
- The script prints one line on stdout for each problem, in the form `<draft>:<line>: <message>`, where the draft is the path as given and the line is a line of the draft. Problems come in the order of their lines. It then exits with 1. With no problem, it prints `No problem found by: <names>.`, with the names of the checks that ran separated by `, `, and exits with 0. When no check applies to the place, it prints `No wording check applies to <place>.` and exits with 0. A wrong number of arguments prints `Usage: node cstack/scripts/check-wording.ts <draft> <place>` on stderr and exits with 2. A draft that cannot be read, or a place outside the repository, prints its reason and the same usage line on stderr and exits with 2. Unit 1 builds these outputs. (2026-12-05, assumption not asked)
- The script reads the draft from its first line, as if it starts outside a fenced code block. Unit 5 builds it. (2026-12-05, assumption not asked)
- Each of the four test files keeps the names of its cases and the strings that its cases expect. Where a test file prints a problem without a line today, as `settings-applied.test.ts` does, its own wrapper keeps that output, and only the logic moves to the module. (2026-12-05, assumption not asked, from the brief of the run)
- The test of the script starts the script with `process.execPath` in a child process. Its drafts live in a temporary folder outside the repository, because a committed draft with a home folder under another name would make `fixtures-public.test.ts` fail. The test imports nothing that does not exist yet at load time. (2026-12-05, assumption not asked)
- The Orca worker rule refuses a draft only for a `.md` place under `cstack/guides/` or `cstack/skills/`, except `cstack/guides/resolve-issue/independent-review.md`. A draft for any other place, such as `docs/plans/`, is not checked for Orca workers. The case that proves negative criterion 3 uses a place under `cstack/guides/` or `cstack/skills/`, and checks that the same draft passes for the independent review guide. Unit 4 builds it, with the case "the wording check script > refuses a draft that starts an Orca worker for a guide or a skill, and accepts it for the independent review guide". (2026-12-05, the user's answer to blocking question 1)
- When a draft holds a word that starts with `rebas` and does not name the `integration` setting, the script also reads the file that already exists at the place. The draft passes that condition when the existing file names the setting. The script reads the existing file only for this condition. It looks for owned phrases and for `rebas` in the draft alone, and it reports only lines of the draft. When nothing exists at the place, the script reads the draft alone. Unit 2 builds it, with the case "the wording check script > lets a draft that says rebase pass when the existing file at the place names the integration setting". (2026-12-05, the user's answer to blocking question 2)
- The real-file cases of `manifest.test.ts`, `guides/settings-applied.test.ts` and `guides/helpers-are-sub-agents.test.ts` also check that a known file is in the list they scan, such as `guides/resolve-issue/update-branch.md` or `guides/resolve-issue/plan.md`. Otherwise a wrong path prefix after the move scans nothing, and the case passes on an empty list. The per-file cases of `fixtures-public.test.ts` loop over `SAMPLE_NAME_FOLDERS`, the same list that the place rule of the sample names reads. Units 1, 3, 4 and 5 build these checks. (2026-12-05, accepted by default)
- The check modules write `import type`, or `type` inside the braces, for every imported type, because Node fails at load time on a type imported without it, although the type check accepts it. The script loads all four modules on each run, even when the place needs fewer, so that the test of the script catches a broken import in any module. Units 1, 3, 4 and 5 follow it. (2026-12-05, accepted by default)
- The script never calls `process.exit()`, as `CLAUDE.md` asks for commands. It sets `process.exitCode` instead. Unit 1 builds it. (2026-12-05, accepted by default)
- The test with "in English" uses a place under `cstack/guides/resolve-issue/`, because the settings check applies only there. (2026-12-05, accepted by default)
- The plan file never writes a home folder path under a name other than `user`, `someone` or `runner`, because a case of `fixtures-public.test.ts` reads every plan file. The test file of the script may hold such a path, because no test scans `cstack/test/` outside `fixtures/` and `e2e/`. It uses a clearly invented name, because the private-names check before publishing reads every line of the diff. (2026-12-05, accepted by default)
- The new paragraph of `CLAUDE.md` says to write the draft file outside the worktree. It also says to keep the fence lines in the draft when the sentence sits in a fenced code block, because the mention scan reads mentions only in inline code and in fenced blocks. (2026-12-05, accepted by default)
- The four checks have these names, in this order in the list of the script: "the values that the settings own", "the names of a sample home folder", "the rule against starting Orca workers" and "the scan of command mentions". Their messages are `"<phrase>" belongs to the settings file`, `"rebase" without the integration setting`, `home path <path> does not use the sample name user, someone or runner`, `this sentence tells Claude to start an Orca worker` and `cstack <text> (<reason>)`. Units 1, 3, 4 and 5 build them. (2026-12-05, assumption not asked)
- Each check function returns `{ line: number; message: string }[]`, where the line counts from 1 in the draft. Each place rule takes the place as a path from the repository root with `/` separators, such as `cstack/guides/resolve-issue/plan.md`. (2026-12-05, assumption not asked)
- Each negative criterion is proven with a patch of `cstack/scripts/check-wording.ts` that stops the script from running the check of that criterion. (2026-12-05, assumption not asked, because `cstack unit break` cannot patch a file under `cstack/test/`)
- The new test cases live in `cstack/test/check-wording.test.ts`, never in the four existing test files. The unit that moves a check runs the existing test file of that check before its commit, and checks that it passes with the same cases as on `main`: 22 in `manifest.test.ts`, 3 in `guides/settings-applied.test.ts`, 7 in `guides/helpers-are-sub-agents.test.ts`, and in `fixtures-public.test.ts` 10 fixed cases and one case per file of its folders. (2026-12-05, assumption not asked)
- None of the four checks reads a private list, so the script prints each problem in full. (2026-12-05, from the code mapping)
- The new paragraph of `CLAUDE.md` names the script and gives its command, and asks to run it on each sentence that a plan fixes word for word. It still names `skill-size.test.ts` and `e2e/chain.ts`, which the script does not cover, and keeps the sentence about the size margin of `skill-size.test.ts`. Line 16 of `CLAUDE.md`, which names `fixtures-public.test.ts` in the public text rule, does not change. (2026-12-05, from the ticket and decision 7 of the specification)

## Architecture

The approach is locked by the ticket and the answers of the question round, so I did not ask for blueprints. Each check moves into one module under `cstack/test/helpers/`, with its logic and the rule of the places where it applies, and its existing test file calls that module. A small script at `cstack/scripts/check-wording.ts` lists the four checks, runs those that apply to the place, and prints the problems. The script sits outside `cstack/test/` only because `cstack unit break` cannot patch a file there. Unit 1 builds the script with the first check, units 2 to 5 add one behaviour or one check each, and unit 6 rewrites the paragraph of `CLAUDE.md`. No new decision since the question round, except the place of the script, which follows from a limit of `cstack` and not from a trade-off.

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

### Unit 1: Run the settings check on a draft with a script

- Files: `cstack/scripts/check-wording.ts`, `cstack/test/helpers/owned-values.ts`, `cstack/test/guides/settings-applied.test.ts`, `cstack/test/check-wording.test.ts`
- Test: `cstack/test/check-wording.test.ts`: the wording check script > refuses a draft that names an owned value for a place under cstack/guides/resolve-issue/, and names its line
- Test: `cstack/test/check-wording.test.ts`: the wording check script > accepts a clean draft with exit code 0 and names the checks that ran
- Test: `cstack/test/check-wording.test.ts`: the wording check script > says that no check applies to a place outside the checked folders
- Test: `cstack/test/check-wording.test.ts`: the wording check script > prints the usage line and exits with 2 when the place is missing
- Negative criterion 1: the wording check script > refuses a draft that names an owned value for a place under cstack/guides/resolve-issue/, and names its line
- Minimum code: Create `cstack/test/check-wording.test.ts` first. It has one describe block, "the wording check script", and a helper that writes the draft text into a new temporary folder under the system temporary folder, starts `process.execPath` with the arguments `cstack/scripts/check-wording.ts`, the draft path and the place, with the repository root as working folder, and returns the exit code, stdout and stderr. The helper removes the temporary folder after the run. The first case writes a draft whose line 1 is `A first line.` and line 2 is `Write the plan in English.`, runs it for the place `cstack/guides/resolve-issue/plan.md`, and expects exit code 1 and a stdout that contains `:2: "in English" belongs to the settings file`. The second case writes `Read the ticket and write the plan.` for the same place, and expects exit code 0 and a stdout that contains `No problem found by: ` and `the values that the settings own`. The third case runs a clean draft for the place `README.md`, and expects exit code 0 and the stdout `No wording check applies to README.md.` once trimmed. The fourth case passes only the draft path, and expects exit code 2 and a stderr that contains `Usage: node cstack/scripts/check-wording.ts <draft> <place>`. Then create `cstack/test/helpers/owned-values.ts`. It holds the list `OWNED`, moved from `cstack/test/guides/settings-applied.test.ts` with the same thirteen phrases in the same order. `ownedValueProblems(text: string): { line: number; message: string }[]` splits the text into lines. For each line, it reports each owned phrase that the line holds, without regard to case, with the message `"<phrase>" belongs to the settings file`. It also reports each line that matches `/\brebas\w*/i` with the message `"rebase" without the integration setting`, but only when the whole text matches neither `` `integration` `` nor `\bintegration setting\b`, without regard to case. `ownedValuesApply(place: string): boolean` is true when the place starts with `cstack/guides/resolve-issue/` or `cstack/skills/resolve-issue/`, no part of the place is `templates`, and the last part is not `settled-decisions.md`. Then create `cstack/scripts/check-wording.ts`, as `## Decisions` describes it, with one check in its list: "the values that the settings own", which uses `ownedValuesApply()` and `ownedValueProblems()`.
- Refactor: Make `cstack/test/guides/settings-applied.test.ts` import `OWNED` if it still needs it, and use `ownedValueProblems()` and `ownedValuesApply()` from the module. Its `scan()` keeps its signature and its output: for each file, one failure for each distinct message, written `<file>: <message>`. The case "finds no owned value in the real skill and guides" builds its skip from `ownedValuesApply()`, on the path from the repository root with `/` separators. It also checks that the files it scans include `guides/resolve-issue/update-branch.md`, written relative to the package folder as the case writes its names. The three cases keep their names and the strings they expect. Before the commit, run `npx vitest run test/guides/settings-applied.test.ts` in `cstack/` and check that its 3 cases pass.
- Commit message: feat(tests): add a script that runs the settings check of the guides on a draft
- Depends on: none

### Unit 2: Read the existing file before the script refuses a rebase

- Files: `cstack/test/helpers/owned-values.ts`, `cstack/scripts/check-wording.ts`, `cstack/test/check-wording.test.ts`
- Test: `cstack/test/check-wording.test.ts`: the wording check script > lets a draft that says rebase pass when the existing file at the place names the integration setting
- Minimum code: The case writes the draft `Then rebase the branch onto the target.`. For the place `cstack/guides/resolve-issue/update-branch.md`, which exists and names the setting, it expects exit code 0. For the place `cstack/guides/resolve-issue/no-such-phase.md`, which does not exist, it expects exit code 1 and a stdout that contains `:1: "rebase" without the integration setting`. `ownedValueProblems()` takes a second, optional argument `existing?: string`. The condition about the integration setting then reads the text and the existing text, and the reports stay on lines of the draft. The script reads the file at the place when it is a regular file, and passes its text as `existing` to the problems of every check. A check that does not need it ignores it.
- Refactor: none
- Commit message: feat(tests): read the existing file at the place before the wording script refuses a rebase
- Depends on: 1

### Unit 3: Check the names of a sample home folder in the script

- Files: `cstack/test/helpers/fixtures-public.ts`, `cstack/test/fixtures-public.test.ts`, `cstack/scripts/check-wording.ts`, `cstack/test/check-wording.test.ts`
- Test: `cstack/test/check-wording.test.ts`: the wording check script > refuses a home folder under another name for a place under docs/plans/, and accepts it for a place under cstack/guides/
- Negative criterion 2: the wording check script > refuses a home folder under another name for a place under docs/plans/, and accepts it for a place under cstack/guides/
- Minimum code: The case writes a draft whose line 1 is `Some text.` and line 2 says that the run wrote to a home folder path. That path is the folder `/Users/`, followed by the clearly invented name `fictional-tester` and the folder `work`. For the place `docs/plans/2026-01-01-1-example.md`, it expects exit code 1 and a stdout that contains `:2:` and the path. For the place `cstack/guides/resolve-issue/plan.md`, it expects exit code 0. In `cstack/test/helpers/fixtures-public.ts`, add `SAMPLE_NAME_FOLDERS`, the list `["docs/plans", "docs/retros"]`. Add `homePathProblems(text: string): { line: number; message: string }[]`, which runs `findHomePaths()` on each line and reports each path with the message `home path <path> does not use the sample name user, someone or runner`. Add `sampleNamesApply(place: string): boolean`, which is true when the place starts with one of `SAMPLE_NAME_FOLDERS` followed by `/`. `findHomePaths()` and `findPrivateText()` do not change. The script adds the check "the names of a sample home folder".
- Refactor: The describe block "every committed plan and retrospective" of `cstack/test/fixtures-public.test.ts` loops over `SAMPLE_NAME_FOLDERS` instead of its own list. Its cases keep their names. Before the commit, run `npx vitest run test/fixtures-public.test.ts` in `cstack/` and check that it passes with its 10 fixed cases and one case for each file of `docs/plans/`, `docs/retros/`, `cstack/test/fixtures/` and `cstack/test/e2e/`.
- Commit message: feat(tests): check the names of a sample home folder in the wording script
- Depends on: 1

### Unit 4: Check the rule against starting Orca workers in the script

- Files: `cstack/test/helpers/orca-workers.ts`, `cstack/test/guides/helpers-are-sub-agents.test.ts`, `cstack/scripts/check-wording.ts`, `cstack/test/check-wording.test.ts`
- Test: `cstack/test/check-wording.test.ts`: the wording check script > refuses a draft that starts an Orca worker for a guide or a skill, and accepts it for the independent review guide
- Negative criterion 3: the wording check script > refuses a draft that starts an Orca worker for a guide or a skill, and accepts it for the independent review guide
- Minimum code: The case writes a draft whose line 1 is `Read the plan.` and line 2 is `Then start an Orca worker for the review.`. For the places `cstack/guides/resolve-issue/plan.md` and `cstack/skills/resolve-issue/agents/executor.md`, it expects exit code 1 and a stdout that contains `:2: this sentence tells Claude to start an Orca worker`. For the place `cstack/guides/resolve-issue/independent-review.md`, it expects exit code 0. For the place `docs/plans/2026-01-01-1-example.md`, it also expects exit code 0. Create `cstack/test/helpers/orca-workers.ts`. `orcaWorkerSentences(text: string): { line: number; sentence: string }[]` is the function of `cstack/test/guides/helpers-are-sub-agents.test.ts`, moved with the same sentence split and the same two patterns, but it takes the text instead of a file name. `orcaWorkerProblems(text: string)` reports each of these sentences at the line where it starts, with the message `this sentence tells Claude to start an Orca worker`. `REVIEW_GUIDE_PLACE` is `cstack/guides/resolve-issue/independent-review.md`. `orcaWorkerRuleApplies(place: string): boolean` is true when the place ends with `.md`, starts with `cstack/guides/` or `cstack/skills/`, and is not `REVIEW_GUIDE_PLACE`. The script adds the check "the rule against starting Orca workers".
- Refactor: `cstack/test/guides/helpers-are-sub-agents.test.ts` keeps a small `orcaWorkerSentences(file)` that reads the file and calls the module. The case "never tell Claude to start an Orca worker, except in the independent review guide" skips each file for which `orcaWorkerRuleApplies("cstack/" + file)` is false, in place of its comparison with `REVIEW_GUIDE`. It also checks that `files` includes `guides/resolve-issue/plan.md`. The case "keeps the sentence of the independent review guide about a launcher for another agent" does not change. The `WHY:` comment stays. The seven cases keep their names. Before the commit, run `npx vitest run test/guides/helpers-are-sub-agents.test.ts` in `cstack/` and check that its 7 cases pass.
- Commit message: feat(tests): check the rule against starting Orca workers in the wording script
- Depends on: 1

### Unit 5: Check the mentions of cstack commands in the script

- Files: `cstack/test/helpers/command-mentions.ts`, `cstack/test/manifest.test.ts`, `cstack/scripts/check-wording.ts`, `cstack/test/check-wording.test.ts`
- Test: `cstack/test/check-wording.test.ts`: the wording check script > refuses a draft that names an unknown cstack command for a place under cstack/skills/, and names its line
- Minimum code: The case writes a draft whose line 1 is `Read the plan.` and line 2 is ``Then run `cstack frobnicate`.``. For the place `cstack/skills/resolve-issue/SKILL.md`, it expects exit code 1 and a stdout that contains `:2: cstack frobnicate`. For the place `docs/plans/2026-01-01-1-example.md`, it expects exit code 0. Create `cstack/test/helpers/command-mentions.ts`. It holds the interface `Mention` and `extractMentions()`, moved word for word from `cstack/test/manifest.test.ts`. `mentionProblems(text: string)` reports each mention that `matchMention()` refuses, at its line, with the message `cstack <text> (<reason>)`. `mentionScanApplies(place: string): boolean` is true when the place starts with `cstack/skills/` or `cstack/guides/`. The module imports `matchMention` from `../../src/manifest.js`, and writes `type` for any type it imports. The script adds the check "the scan of command mentions".
- Refactor: `cstack/test/manifest.test.ts` imports `extractMentions` from the module, with `type` for the `Mention` type if it needs it. Its `scan()` keeps its signature and its output, `<file>:<line>: <message>`, and gets its problems from `mentionProblems()`. The case "passes on the real skills and guides" also checks that the files it scans include `guides/resolve-issue/update-branch.md`, and that `mentionScanApplies()` is true for each of them, on the path from the repository root. The 22 cases keep their names and the strings they expect. Before the commit, run `npx vitest run test/manifest.test.ts` in `cstack/` and check that its 22 cases pass. This unit is the last code unit, so also run `npm run typecheck` and `npm test` in `cstack/` before its commit.
- Commit message: feat(tests): check the mentions of cstack commands in the wording script
- Depends on: 1

### Unit 6: Name the script in CLAUDE.md

- Files: `CLAUDE.md`
- No test: the change is prose in the conventions file, and no test reads it.
- Minimum code: Replace the paragraph of the section "Commands" that starts "Some tests read the words of every guide and agent prompt" with this paragraph, word for word: "Some tests read the words of every guide, agent prompt or plan, so a change of wording can break them. Before a plan fixes the words of a new sentence, write the sentence into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft> <place>` from the repository root. The place is the path of the file where the sentence will go, such as `cstack/guides/resolve-issue/plan.md`. The script runs four checks of the test suite on the draft: the scan of `cstack` command mentions, the values that the settings own, the rule against starting Orca workers, and the names of a sample home folder. It prints each problem with its line, and it exits with 1 when it finds one. When the sentence sits in a fenced code block, keep the fence lines in the draft, because the scan of command mentions reads only inline code and fenced blocks. The script does not cover `skill-size.test.ts` and `e2e/chain.ts`, so run these two tests on the new sentence too. `skill-size.test.ts` counts `SKILL.md` and `ticket.md` together, with almost no margin." Change nothing else in `CLAUDE.md`.
- Refactor: none
- Commit message: docs: name the wording check script in CLAUDE.md
- Depends on: 1, 2, 3, 4, 5

## Documentation duties

- The paragraph of `CLAUDE.md` about the tests that read the words of the guides: applies, written to `CLAUDE.md` by unit 6.
- A decision record: does not apply. The script never ships, and its header comment gives the reason for the resolve hook.
- The specification page `docs/projects/run-lessons-into-checks.md`: does not apply. The default of its open question 3 applies as written, and the brief keeps this change to the test helpers, the script, the four test files and `CLAUDE.md`.
- `README.md`: does not apply. It describes the shipped tool, and the script serves only this repository.
- A comment on the ticket #162: applies, written to #162 in the document phase.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: where the Orca worker rule applies
The ticket says that a draft that tells Claude to start an Orca worker "is refused for any place except the independent review guide". The test applies this rule only to the `.md` files under `cstack/guides/` and `cstack/skills/`. Should the script apply it only there, or to every place, such as a plan under `docs/plans/`? I recommend only there, as the test does. I checked it: the rule does not understand a negation, so on the committed plans it refuses 221 sentences in 28 files, because they quote "Never start an Orca worker".
- For: the user
- Answer: only where the test applies it, that is the `.md` files under `cstack/guides/` and `cstack/skills/`, except the independent review guide. The user, on 2026-12-05.

### Question 2: a draft that says "rebase"
The settings test refuses a guide that says "rebase" only when the whole guide never names the `integration` setting. A draft is often a single sentence of a guide. When a draft says "rebase" without naming the setting, should the script also read the file that already exists at the place, and let the draft pass when that file names the setting? I recommend yes. I checked it: line 18 of `cstack/guides/resolve-issue/update-branch.md` says "rebase" without the setting, and the test passes only because line 8 names it. Read alone, that sentence would be refused.
- For: the user
- Answer: yes. When a draft says "rebase" without naming the setting, the script also reads the file that already exists at the place, only for that condition, and it reports only lines of the draft. The user, on 2026-12-05.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

- The script applies the Orca worker rule only to the `.md` files under `cstack/guides/` and `cstack/skills/`, as its test does, and not to every place. Blocking question: 1

## Review log

Impact notes. The moved symbols are `OWNED`, `extractMentions`, `orcaWorkerSentences`, `findHomePaths` and the scan functions. Outside the diff, only the four test files and the new modules use them, and only older plan files mention them in prose. The four test files were run by their units with the same case counts as before, and the full `npm test` and `npm run typecheck` passed after unit 5. The branch changes no guide, agent prompt, `package.json` or `.cstack/settings.json`.

Findings. The correctness, security and conventions reviewers found nothing at high confidence. Fixed: the script loaded its modules by bare path, which breaks on a path with `#` or `%`, so it now uses `pathToFileURL` (commit "fix(tests): load the check modules of the wording script by file URL"). Declined, because of the Decisions line that says the place resolves from the current folder: a run from `cstack/` with a place written from the repository root silently finds no check. `CLAUDE.md` says to run from the repository root. Follow-up for the user if wanted: make that case exit with 2. Declined, as not worth the change: the simplicity suggestions to drop the `name` field and the wrapper lambdas, and a place folder that starts with two dots is read as outside the repository.

Independent review: no change made, no bug, security problem or broken convention found. The full test suite and the type check passed, and the script alone type-checked with the same strict options. Judgment calls for the pull request body: (1) the script silently exits with 0 when the place is written from the wrong folder, for example from `cstack/`, and a follow-up could make that case exit with 2; (2) the script lists its checks in a slightly different order from the Decisions list, which only changes the order of names in the "No problem found by:" line; (3) the Orca worker rule applies only to the `.md` files under `cstack/guides/` and `cstack/skills/`, as the user chose in blocking question 1.

## Briefing

### What you should know about what was built

The branch adds `cstack/scripts/check-wording.ts`, which runs four wording checks of the test suite on a draft, chosen by the place where the text will go. The logic of the four checks moved into modules under `cstack/test/helpers/`, which the tests and the script now share, and `CLAUDE.md` names the script. It does what the ticket asked, with the two choices made at the question round: the Orca worker rule applies only to the guides and skills, and a "rebase" passes when the existing file names the `integration` setting.

I checked it myself: the test file of the script passes its 8 cases, and a draft that says "in English" for a guide fails with its line.

**What to watch.**

- Run from `cstack/` with a place written from the repository root, the script prints "No wording check applies to …" and exits with 0. I reproduced it. The trap is real, because `CLAUDE.md` runs the npm commands from `cstack/`, and an agent often stays there. It would then believe its sentence is clean. A small fix would close it: exit with 2 when the folder of the place does not exist.
- `cstack/test/manifest.test.ts` changes with every new command. An open branch that touches it will conflict with the move of `extractMentions()`. Keep the version that imports it from `cstack/test/helpers/command-mentions.ts`.
- `npm run typecheck` does not cover the script, because `cstack/tsconfig.json` leaves out `cstack/scripts/`. Only its test protects it, so new logic belongs in the modules, not in the script.

#### Details

The build matches the approved plan. `cstack/scripts/check-wording.ts` (95 lines) registers a resolve hook (line 17), loads the four modules by file URL (lines 54 to 57), filters the checks by place (line 81), sorts the problems by line (line 86) and sets `process.exitCode` (lines 36 and 92). The modules are `cstack/test/helpers/owned-values.ts`, `cstack/test/helpers/orca-workers.ts`, `cstack/test/helpers/command-mentions.ts`, and the additions to `cstack/test/helpers/fixtures-public.ts`. The minimum Node version in `engines.node` of `cstack/package.json` (line 15) is 26, and continuous integration uses `lts/*` (`.github/workflows/ci.yml`, line 29), so type stripping and `registerHooks()` are both available there. On 2026-12-07 I ran `npx vitest run test/check-wording.test.ts` in `cstack/`, and its 8 cases passed. I also ran the script by hand on a draft that says "in English" for `cstack/guides/resolve-issue/plan.md`: it printed line 1 and exited with 1.

The wrong-folder trap is the most likely failure in daily use. The script resolves the place from the current folder (`cstack/scripts/check-wording.ts`, line 48), as the Decisions section asks. From `cstack/`, the place `cstack/guides/resolve-issue/plan.md` becomes `cstack/cstack/guides/...`, no check applies, and the script exits with 0 (lines 82 to 84). I reproduced it on 2026-12-07: from `cstack/`, the same draft exited with 0, and with the place `guides/resolve-issue/plan.md` it exited with 1. `CLAUDE.md` tells the reader to run `npm ci`, `npm test` and `npm run typecheck` from `cstack/`, so an agent that just ran the tests is likely to be there. The new paragraph of `CLAUDE.md` says "from the repository root", which is correct but easy to miss. The code reviewers and the independent review both raised it, and the review log declined it because of the Decisions line. A fix would exit with 2 when the parent folder of the place does not exist, with a message that names the repository root. A new file in a new folder would then need its folder first, which is rare. I rejected making the place always relative to the repository root, because it would break the plain path resolution that the user accepted. If nobody acts, a plan writer may skip a real check without noticing, and the test suite still catches the sentence at build time, as before this ticket. This question is for the user, non-blocking, because the ticket is complete and correct either way: "Run from `cstack/` with a place written from the repository root, the wording check script silently finds no check and exits with 0. Do you want a follow-up ticket that makes it exit with 2 when the folder of the place does not exist?"

The move of `extractMentions()` out of `cstack/test/manifest.test.ts` is the hidden coupling of this branch. The code mapping already noted that this file changes with each new command, together with `cstack/src/manifest.ts`, `cstack/src/cli.ts` and `cstack/test/cli.test.ts`. A branch that adds a command usually adds a case near the scan, and git will show a conflict where the old function body was. The right resolution keeps the import from `cstack/test/helpers/command-mentions.ts` and drops any copy of the old body. A duplicated body would still pass the tests, so a careless merge would bring back two copies of the check, which this ticket exists to avoid.

The script sits outside the type check. `cstack/tsconfig.json` includes only `src` and `test`, so `npm run typecheck` never reads `cstack/scripts/check-wording.ts`. The independent review type-checked it alone with the same strict options, and its test runs it on every `npm test`, so a crash shows. A wrong type that does not crash would not show. Adding `scripts` to the `include` of `cstack/tsconfig.json` was the other option, but `cstack/scripts/record-orca.ts` imports from `dist/` and would then need a build before the type check, so I would not change it in this ticket.

The earlier questions were all resolved as answered. Blocking question 1, where the Orca worker rule applies, is built in `orcaWorkerRuleApplies()` (`cstack/test/helpers/orca-workers.ts`, line 23), and `cstack/test/guides/helpers-are-sub-agents.test.ts` now skips its files with the same rule. Blocking question 2, a draft that says "rebase", is built in `ownedValueProblems()` (`cstack/test/helpers/owned-values.ts`, line 21), which reads the existing file only for the integration condition and reports lines of the draft only. The non-blocking question about where the script lives ended at `cstack/scripts/check-wording.ts`, for the reason given under "Architecture options". The six points accepted by default are all in the code: the presence checks in the real-file cases, the `type` imports, `process.exitCode`, the "in English" place under `cstack/guides/resolve-issue/`, no wrong home folder in the plan, and the two practical sentences of `CLAUDE.md`.

Two small differences from the plan change nothing. The script lists its checks in a different order from the Decisions list, which only changes the order of names in the "No problem found by:" line. The review added `pathToFileURL` for the module imports, so that a checkout path with `#` or `%` still loads.

I checked security, data model lock-in, scale, operations and cost, UX edge cases and reversibility, and found nothing: the change is test code and a script that never ships, and a revert undoes it.

## Non-blocking questions

- Run from `cstack/` with a place written from the repository root, the wording check script silently finds no check and exits with 0. Do you want a follow-up ticket that makes it exit with 2 when the folder of the place does not exist? For: the user. Answer: on 2026-12-07 the user asked to fix it in this pull request instead of a follow-up ticket, and commit 52facdb makes the script exit with 2.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(tests): add a script that runs the wording checks on a draft

````markdown
## What this adds

Some tests of this repository read the words of every guide, agent prompt and plan, and refuse some sentences. A plan that fixes a sentence word for word could carry one of these sentences until the build. This change adds a script that runs four of these checks on a draft, before the plan is approved.

You run it from the repository root with `node cstack/scripts/check-wording.ts <draft> <place>`. The draft is a file with the text. The place is the path where the text will go, and it decides which checks apply. The script prints each problem with its line and exits with 1 when it finds one. It needs no build, and it never ships.

The four checks are the scan of `cstack` command mentions, the values that the settings own, the rule against starting Orca workers, and the names of a sample home folder. The logic of each check now lives in a module under `cstack/test/helpers/`. The four existing test files call these modules, so the tests and the script share one copy. Their cases keep their names. The paragraph about these tests in `CLAUDE.md` now names the script, in its own commit.

## Decisions worth knowing

- The script sits in `cstack/scripts/`, not under `cstack/test/`, because `cstack unit break` refuses a patch to a file under a test folder. It registers a resolve hook so that Node can load the `.ts` modules that import each other with a `.js` ending.
- The Orca worker rule applies only to the `.md` files under `cstack/guides/` and `cstack/skills/`, as the test does. The ticket said "any place", but on the committed plans the rule would refuse many sentences that only quote "never start an Orca worker". The user chose this.
- When a draft says "rebase" without naming the `integration` setting, the script also reads the file that already exists at the place. The draft passes when that file names the setting. The user chose this too.

## Review

The independent reviewer changed nothing and found no bug. It raised three judgment calls: the script exited with 0 when the place was written from the wrong folder, the checks are listed in a slightly different order from the plan, and the Orca rule covers fewer places than the ticket text. The first one is fixed here. The script now exits with 2 for a place whose folder does not exist, and its message names the place and says that the place is a path from the repository root. The second point changes only the order of names in one message, and the third is the decision above. A reviewer also had the script load its modules by file URL, so paths with `#` or `%` work.

The plan file is `docs/plans/2026-12-05-162-add-a-script-that-runs-the-wording-checks-of-this-repository-on-a-draft.md`. `npm test` and `npm run typecheck` pass in `cstack/`.

Fixes #162
````

## Documentation

- Comment on ticket #162 (https://github.com/gambitl/claude-code-stack/issues/162), posted on 2026-12-07 with `cstack tracker comment`.
- Dependent tickets: none, because the ticket feeds no other ticket.
- Decision record: none, as the plan says. The script's header comment gives the reason for the resolve hook.
- `CLAUDE.md`: the paragraph about the wording checks, written by unit 6.

## Executor notes

- A foreground shell loop with sleep returned at once, and a monitor on `git log | grep 'Cstack-Unit: 1'` matched an old commit. I waited with monitors on the plan status and on the commit subjects instead.
- `cstack unit break` refused a patch to `cstack/test/helpers/fixtures-public.ts` in unit 3, because it is under a test folder. The implementer broke the script instead, as the plan allows.
- The implementer of unit 5 added the command mentions check after the Orca check, not in the order of the Decisions list. Nothing reads that order.

## Hand-off log

<one entry per executor run, dated: what the run did and which report it returned. The user's answers go in "Decisions", not here.>

- 2026-12-07, executor run 1: moved ticket #162 to "in progress" with cstack tracker move. Started the build on the branch gambitl/wording-check-script.
- 2026-12-07, executor run 1, build: built units 1 to 6, each with its commit and trailer. The full npm test and the type check passed after unit 5.
- 2026-12-07, executor run 1, review to ready: ran the four reviewers and the independent review, documented the ticket, got the briefing, drafted the pull request, and returned a done report.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

**I need your answer before I plan.**

**Should the script apply the Orca worker rule only to the guides and skills, as the test does?** The rule does not understand a negation. On the committed plans, it refuses 221 sentences in 28 files, because they quote "Never start an Orca worker". The ticket says "refused for any place except the independent review guide", so the narrower choice changes an acceptance criterion, and I will record it as such. I recommend the narrower choice, because the script must agree with the test suite.

**When a draft says "rebase" without naming the `integration` setting, should the script also read the file that already exists at the place?** A draft is often one sentence. Line 18 of the update-branch guide passes the test only because line 8 names the setting. I recommend yes: the script reads the existing file only for that condition, and it reports problems only on lines of the draft.

**I will do this unless you say no.**

- Each real-file test case also checks that a known file is in its list. Otherwise a wrong path prefix after the move scans nothing, and the case passes forever. (accepted by default, 2026-12-05)
- The check modules write `import type` for every type import, and the script loads all four modules on each run. So its own test catches a broken import, which the type check cannot see. (accepted by default, 2026-12-05)
- The script sets `process.exitCode` and never calls `process.exit()`, as `CLAUDE.md` asks for commands. (accepted by default, 2026-12-05)
- The test with "in English" uses a place under `cstack/guides/resolve-issue/`, because the settings check applies only there. (accepted by default, 2026-12-05)
- The plan never writes a home folder path with a wrong name. One test case reads every plan file, this one included. (accepted by default, 2026-12-05)
- The new paragraph of `CLAUDE.md` says to write the draft outside the worktree, and to keep the fence lines when the sentence sits in a code block. (accepted by default, 2026-12-05)

**I checked it myself.**

- With the local Node, the resolve hook works without any warning. A type imported without the `type` keyword makes the script crash at load time, although the type check accepts it.

#### Details

The Orca worker rule is blocking, and the user has to answer it, although a test measured its effect. A copy of `orcaWorkerSentences()` (`cstack/test/guides/helpers-are-sub-agents.test.ts`, line 38) found 221 sentences in 28 files of `docs/plans/`. I agree with the recommendation of the draft. The test applies the rule only to `.md` files under `cstack/guides/` and `cstack/skills/` (line 22), and spares only the review guide (line 10). Applying it everywhere would refuse almost every plan. Teaching the rule to read a negation would change a test that must keep its cases, so I rejected it. Negative criterion 3 says "refused for any place except the independent review guide". If the user takes the narrower choice, the plan must write this line under "Changes to what the ticket fixes": "- The script applies the Orca worker rule only to the `.md` files under `cstack/guides/` and `cstack/skills/`, as its test does, and not to every place. Blocking question: 1". The unit that proves negative criterion 3 then uses a place under `cstack/skills/` or `cstack/guides/`. If nobody decides, the assumption in "Decisions" applies the rule as the test does, and the ticket text stays out of step with the build.

The "rebase" question is blocking, and the user has to answer it. The test reads the whole file (`cstack/test/guides/settings-applied.test.ts`, line 44). `cstack/guides/resolve-issue/update-branch.md` passes only because line 8 names the setting while line 18 says "rebase". I agree with the recommendation. The script reads the existing file only to decide whether the setting is named. It looks for owned phrases and for "rebase" in the draft alone, and it reports lines of the draft. When nothing exists at the place yet, the script reads the draft alone. One limit remains. A draft that replaces the whole file and drops the setting still passes the script, but the test suite catches it later. Printing a warning for every "rebase" was the other option, and I rejected it because the plan writer would learn to ignore it.

Each real-file case gets a presence check. Commit `cb8ffab` already fixed a skip that matched the absolute path and skipped every file. After this ticket, the place rule maps a path from the repository root, such as `cstack/guides/...`, to a path inside the package, such as `guides/...`. The tests compute their root as the package folder (`settings-applied.test.ts`, line 7, and `helpers-are-sub-agents.test.ts`, line 9). A wrong prefix makes the file list empty, and `toEqual([])` passes on an empty list. So each real-file case also expects a known file, such as `guides/resolve-issue/update-branch.md`, in the list it scans. This follows the brief's rule that a case that checks an absence also checks a presence.

The type imports are the main trap of running TypeScript with Node. `cstack/tsconfig.json` has no `verbatimModuleSyntax` option. So `tsc` accepts `import { CommandEntry } from "../../src/manifest.js"`, and vitest drops the unused name when it compiles. Node only strips types: it keeps that import and fails, because the module has no such export at run time. I reproduced it on 2026-12-05 in a scratch folder with the local Node. The same import written with `type` loaded, and the hook printed no warning. The modules must therefore write `import type`, or `type` inside the braces, as `cstack/test/manifest.test.ts` line 6 already does. The script loads all four modules on each run, even when the place needs fewer, so that the script's test fails on a broken import in any module. Turning on `verbatimModuleSyntax` would cover every file of `src` and `test`, so it is out of scope.

The exit code follows the rule of `CLAUDE.md`, line 32, which forbids `process.exit()` because it can cut output that goes into a pipe. The script sets `process.exitCode`.

The test with "in English" must use a place under `cstack/guides/resolve-issue/`. The settings check applies only there (`settings-applied.test.ts`, line 66). A place such as `cstack/guides/cstack-example/plan.md` would pass, and the test would then fail for a reason that has nothing to do with the script.

The plan must not write a home folder path under a wrong name. `cstack/test/fixtures-public.test.ts`, line 73, makes one case for each file of `docs/plans/` and `docs/retros/`, and this plan file is one of them. The plan describes that draft in words. The test file of the script may hold the path, because no test scans `cstack/test/` outside `fixtures/` and `e2e/`. It uses a clearly invented name, because the private-names check before publishing reads every line of the diff.

The new paragraph of `CLAUDE.md` needs two practical sentences. The brief forbids a temporary copy inside the worktree, so the draft file goes outside it. `extractMentions()` reads mentions only in inline code and in fenced blocks, and the script reads a draft as if it starts outside a fence. So a sentence that sits in a code block keeps its fence lines in the draft. Otherwise its mentions are not checked.

Neither question needs someone outside the conversation. I checked security, data model lock-in, scale, operations and cost, and reversibility, and found nothing: the change is test code and a script that never ships, and a revert undoes it.

### Open questions and answers

1. Blocking question 1, where the Orca worker rule applies. Recommended: only where the test applies it. The user accepted the recommendation on 2026-12-05. Tested: a copy of `orcaWorkerSentences()` run on every file of `docs/plans/` on 2026-12-05 found 221 sentences in 28 files.
2. Blocking question 2, a draft that says "rebase". Recommended: read the existing file at the place too. The user accepted the recommendation on 2026-12-05. Tested: `grep` of `rebas` and of the `integration` setting in `cstack/guides/resolve-issue/` and `cstack/skills/resolve-issue/` on 2026-12-05. Only `update-branch.md` says "rebase" among the guides, and its line 18 passes only because line 8 names the setting.
3. Non-blocking: where the script lives and how it runs. Recommended: `cstack/test/check-wording.ts`, started with `node cstack/test/check-wording.ts <draft> <place>`. A file under `cstack/test/` is type-checked, and vitest does not run it, because its name does not end in `.test.ts`. A file under `cstack/scripts/` would not be type-checked. Node does not map an import of `./x.js` to `./x.ts`, so the script registers a resolve hook with `registerHooks()` of `node:module`, then loads the check modules with a dynamic `import()`. Tested on 2026-12-05 in a scratch folder with the local Node: the plain import fails with `ERR_MODULE_NOT_FOUND`, and the hook with a dynamic import works. The answer is written in `## Decisions` as an assumption not asked. The user did not object on 2026-12-05. At the plan, I found that `cstack unit break` 0.4.1 refuses a patch to any file under a folder named `test`, so the script moved to `cstack/scripts/check-wording.ts`. The user sees this change at the approval gate.

### Architecture options

No blueprints: the ticket and the answers of the question round left no real choice. The one change at the plan is the place of the script. The installed `cstack` 0.4.1 treats every file under a folder named `test` as a test file (`isTestFile()` in `cstack/src/unit-files.ts`), and `cstack unit break` refuses to patch a test file (`cstack/src/unit-break.ts`, line 43). The modules of the ticket live under `cstack/test/helpers/`, so no negative criterion could be proven if the script lived under `cstack/test/` too. The script therefore lives at `cstack/scripts/check-wording.ts`, next to `cstack/scripts/record-orca.ts`. The cost is that `npm run typecheck` does not cover the script, so the script stays small and its test runs it on every `npm test`.
