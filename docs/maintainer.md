# Notes for the maintainer

This page is for the person who maintains this repository. A user of `cstack` does not need it. It covers the release of a new version, the copy of the personal Claude Code configuration, the frozen prose skills and the rule that keeps work information out of this public repository.

## Publish a release

A push of a tag that starts with `v`, such as `v0.9.0`, starts the workflow `.github/workflows/release.yml`. The workflow runs `npm ci` and `npm test` in `cstack/`. Then it packs `cstack` and creates the GitHub release with that file. The release first gets notes that GitHub writes by itself.

Write the real notes in `docs/releases/v<version>.md`, in the shape of the notes of the previous version. After the release exists, replace the automatic notes with `gh release edit v<version> --notes-file docs/releases/v<version>.md`. Then install the release as a user does, run `cstack skills install`, and check that `cstack doctor` exits with 0.

## Check the guards before a release

One eval case checks that the hook of the plugin runs inside a trial. An eval case is a scripted test of a skill in a real Claude Code session. You run this one by hand before each release. It never runs in continuous integration. Each trial is a real Claude Code session, so each trial counts against your usage.

The case is `hook-in-trial`. Its session runs `git stash list`, which the hook always refuses. Then it starts a sub-agent that runs the same command. A trial passes only when all four graders pass. Two of them look for the two refusals in the log of the hook. One trial is enough, because the hook either runs or does not.

Run the command below from the root of the repository. Replace the last value with a folder outside the repository.

```
claude plugin eval <plugin folder> --case hook-in-trial --scaffold --trust-plugin --allow-tools Bash --ablation none --runs 1 --no-publish --keep-temp --output-dir <a folder outside the repository>
```

The plugin folder that you give and the `cstack` on your PATH must come from the same version. For example, the plugin folder on `main` holds a hook that `cstack` 0.4.1 cannot run, so every tool call of a trial would be refused. To measure an installed release, build the plugin folder from its tag with `git archive`. Then add the `evals/` folder of your checkout to it.

The README of the case says more. Read `cstack/skills/resolve-issue/evals/hook-in-trial/README.md`.

## The copy of the configuration

The folder `config/` keeps a copy of the personal Claude Code configuration of the maintainer. The live setup stays in `~/.claude`. Editing a file in `config/` does not change how Claude Code behaves.

`INVENTORY.md` is the best place to start. It is a readable summary of every hook, plugin, MCP server and skill of that configuration. MCP, the Model Context Protocol, is how Claude Code connects to outside tools such as Linear or GitHub. The sync script rebuilds the summary each time.

The folder `config/` holds these raw files.

- `CLAUDE.md` holds the global instructions, which Claude reads in every project.
- `settings.json` holds the settings. The hooks are defined inside this file, under the key `hooks`.
- `statusline-command.sh` draws the status line at the bottom of the terminal.
- `installed-plugins.json` records which plugins are installed, and at which version.
- `mcp-servers.json` lists the MCP servers declared at user level. Every secret value in it is replaced with `<redacted>`.

### Update the copy

Run the sync script from the repository folder.

```sh
./sync.sh            # copy the files and show what changed
./sync.sh --commit   # copy, then commit and push if anything changed
```

The script copies the configuration into `config/` and rebuilds `INVENTORY.md`. It never touches `cstack/` or `skills/`. A sync commit holds only `config/` and `INVENTORY.md`, even when you staged other files before.

Before it writes anything, the script replaces every name of the private list with its replacement. Then it searches the new files for anything that looks like a token or a private key. It also checks that no name of the private list is left. When one of these checks fails, it stops and leaves the working tree unchanged. When the private list is missing or empty, it stops at once.

Read the diff before you run `./sync.sh --commit`. The redaction only knows the names on the list.

### What stays out of the copy

Some things stay out of the repository, because they are private, very large, or owned by another tool.

- Conversation history, session transcripts, file backups, caches and telemetry stay out.
- The rest of `~/.claude.json` stays out, because it holds the login state and the data of each project.
- The skills that other tools install and update stay out. These are the skills synced from claude.ai, the skills of the Superset app, and the skills that `cstack` installs. `INVENTORY.md` lists their names.
- The evaluation folders of skill-creator stay out. Their names end in `-workspace`, and they hold test runs, not skills.
- The memory files under `~/.claude/projects` stay out, because they hold notes about work projects.

## The frozen prose skills

The skills in the folder `skills/` are frozen. They match the tag `prose-skills-final`, and nobody improves them here anymore. The `pull-skills.sh` script installs them into `~/.claude/skills`, for example on a computer that has older skills.

```sh
./pull-skills.sh           # show which skills would change, write nothing
./pull-skills.sh --apply   # replace those skills, after backing them up
```

The script reads the skills from the tag as it is on GitHub, whatever branch is checked out in this folder.

The script replaces only the skills that the tag holds. It first moves the old version of each one into a dated folder under `~/.claude/skill-backups`. This includes a `resolve-issue` skill that `cstack` installed, which the script replaces too. To get the skill of `cstack` back afterwards, run `cstack skills install --adopt resolve-issue`.

Skills installed by other tools, and local skills that the tag does not hold, stay as they are. The script handles only skills. The settings and the other configuration files belong to one computer, so it does not copy them.

The folder `scripts/` holds the helper scripts of the sync, and their tests. They are plain scripts. Run their tests by hand for now, for example `scripts/test_sync.sh`.

## Keep work information out

This repository is public on purpose. Anyone can read it, so it must never hold work information. Never write the name of an employer or a client here, in a file or in an issue. Never quote a ticket key from work. Never give a count taken from work retrospectives. The `CLAUDE.md` of the repository gives the full rule.

To enforce this, keep a private list of names outside the repository, at `~/.config/claude-code-stack/private-names.txt`. Give the file the permission 600, and never commit it. Write one entry per line. The scripts ignore blank lines and lines that start with `#`.

An entry is either `name` or `name==>replacement`. A line without `==>` uses `<private>` as the replacement. Matching ignores case. The entries apply from top to bottom, so put a longer entry before a shorter one that it contains.

Three scripts read this list.

- `sync.sh` replaces the names before it writes a file.
- `scripts/rewrite_history.sh` removes the names from the whole git history. It first saves a bundle of the old history in your home folder. Without `--push`, it only shows what it would push.
- `scripts/private_names.py` checks files for names that remain.

No script prints a name from the list. They print the line number of the entry instead.
