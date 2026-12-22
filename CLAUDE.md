# Conventions for this repository

This file tells Claude and the skills how work is organised in this repository. Read it before you plan or create anything here.

## Where things live

- **Tracker.** The tickets are GitHub issues in this repository. A project is an epic, which is a parent issue with the `epic` label. The tickets of an epic are its sub-issues. A wave is a set of tickets that can start at the same time. Each wave is a GitHub milestone. GitHub issues have no "in progress" or "in review" state. The labels `in progress` and `in review` play that role, and a ticket carries at most one of them.
- **Specification pages.** Each project has one specification page, at `docs/projects/<project-slug>.md`. The epic links to it, and it links back to the epic.
- **Architecture decision records.** An architecture decision record (ADR) explains one technical choice and its reasons. ADRs live in `docs/decisions/`.
- **Layer labels.** `cstack` is the command-line tool that this repository builds. The `cli` label marks work on its code. The `skill` label marks work on the prose of skills and agent prompts. The `tests` label marks work on tests and continuous integration. A commit that changes code, prompts or tests uses its layer label as scope, as in `fix(cli): ...`. A fix after a review keeps that scope. Commit code and documentation separately.
- **Language.** Everything written in this repository and in its issues is in English.
- **Design.** No project here has a user interface. Every project is a command-line tool or prose. No design stage applies.

## Public text rule

This repository is public. Never write the name of an employer or a client in it or in its issues. Never quote a ticket key from work. Never give a count taken from work retrospectives. The token and time results of a comparison are the only figures from work that you may publish. Keep any copy of a work ticket in a private repository. In `docs/plans/` and `docs/retros/`, a sample home folder uses the name `user`, `someone` or `runner`, even inside a copied ticket. Otherwise `fixtures-public.test.ts` fails. Every commit carries the GitHub no-reply address, the one that ends in `@users.noreply.github.com`, as author and as committer. The shared `.git/config` of the maintainer's clone sets it, but a fresh clone falls back to the global address. So check `git log --format='%ae %ce'` before the first push.

## Commands

You run these commands from the `cstack/` folder. `npm ci` installs the packages. When Orca creates a new worktree, the setup hook in `orca.yaml` runs `npm ci` in `cstack/`. If `cstack/node_modules` is missing, for example because the setup was skipped or the worktree was made with `git worktree add`, run `npm ci` there before the first type check or test run. `npm test` runs the tests. `npm run typecheck` checks the types. `npm run build` compiles `cstack/src/` into `cstack/dist/`.

The full `npm test` takes about 90 seconds, so give it a shell timeout above two minutes. `cstack/test/report.test.ts` prepares its git repositories once and copies them for each case, so its cases stay fast on a busy machine. Other test files still build a new git repository for each case. When the machine is busy, for example while several test runs go at once, one of their cases can take longer than the five-second timeout of vitest. When only one file fails, run it alone before you look for a bug.

The code lives in `cstack/src/`. Each command has its own file in `cstack/src/commands/`. Every command also has an entry in `cstack/src/manifest.ts`, which defines the common exit codes. The tests live in `cstack/test/`. The skills that `cstack` ships live in `cstack/skills/<skill name>/`. The phase guides live in `cstack/guides/<skill name>/<phase>.md`.

Some tests check every command or every shipped skill, so a new one must pass them too. `cstack/test/cli.test.ts` and `cstack/test/manifest-implemented.test.ts` run each built command with an unknown flag. So a command checks its arguments before it reads git or starts another tool, and it prints its usage line exactly as `cstack/src/manifest.ts` writes it. `cstack/test/skills-install.test.ts` lists the shipped skills, so a new folder under `cstack/skills/` changes what it expects.

Some tests read the words of every guide or agent prompt, so a change of wording can break them. Before you fix the words of a new sentence, write the sentence into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft> <place>` from the repository root. The place is the path of the file where the sentence will go, such as `cstack/guides/resolve-issue/check.md`. The script runs four checks of the test suite on the draft: the scan of `cstack` command mentions, the values that the settings own, the rule against starting Orca workers, and the names of a sample home folder. It prints each problem with its line, and it exits with 1 when it finds one. It exits with 2 when the folder of the place does not exist, for example when you run it from `cstack/` with a place written from the repository root. When the sentence sits in a fenced code block, keep the fence lines in the draft, because the scan of command mentions reads only inline code and fenced blocks. The script does not cover `skill-size.test.ts` and `e2e/chain.ts`, so run these two tests on the new sentence too. `skill-size.test.ts` counts `SKILL.md` and `understand.md` together, with almost no margin.

The minimum Node version is written in one place only, which is `engines.node` in `cstack/package.json`. Do not copy that number into any other file.

A command prints through the `io` argument of `run` and returns its exit code. No code calls `process.exit()`, because on macOS it can cut output that goes into a pipe. Set `process.exitCode` instead.

When a `cstack` command or the hook refuses an action, its message says what happened and what to do next. A guide or an agent prompt never describes a refusal. So a new or changed refusal changes no guide. A late refusal is the one exception. It comes long after the action that caused it, such as a commit subject that is checked only at the push. For a late refusal, the prose keeps one line that prevents the mistake, and this line does not explain the refusal. The messages of the commands that take `--run` may name the steps of `resolve-issue`. The messages of `cstack tracker` stay generic, because another skill can call these commands. [ADR-CCR-A](docs/decisions/ADR-CCR-A-where-the-action-after-a-refusal-lives.md) explains this rule.

An in-place edit with `sed` depends on the system. On macOS, `sed` is the BSD one, which needs `sed -i ''`, and the GNU form `sed -i` fails there. On Linux, including WSL 2, `sed` is the GNU one, which needs `sed -i`, and the BSD form `sed -i ''` fails there.
