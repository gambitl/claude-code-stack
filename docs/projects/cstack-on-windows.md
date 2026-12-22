# cstack on Windows through WSL 2

Epic: https://github.com/gambitl/claude-code-stack/issues/333

## 1. Context and problem

`cstack` is the command-line tool that this repository builds. It does the mechanical steps of the `resolve-issue` skill, which takes one ticket all the way to a pull request. During a run, a hook of Claude Code calls `cstack hook pre-tool-use` before each tool call, and this hook can refuse the call.

Today `cstack` runs only on macOS. Before a first run, `cstack doctor` checks the machine. It refuses any machine that is not a Mac.

The maintainer is moving to a Windows PC. From now on, they need to run `resolve-issue` on their tickets from that PC. This is their priority project, and it starts on 2026-12-22.

The maintainer starts each run from Orca. Orca is a desktop app that opens a git worktree and a terminal for each task.

Windows offers two ways to run `cstack`. WSL 2 is a Linux system that runs inside Windows. Claude Code supports it officially, and Orca can open its terminals. Native Windows means running `cstack` directly in Windows, with Git Bash or PowerShell. Git Bash is the small POSIX shell that comes with Git for Windows. PowerShell is the shell of Windows.

An audit of the code on 2026-12-22 compared the two ways. Inside WSL 2, `cstack` runs as on Linux. On that day, the full test suite passed on Linux, in a Debian container with Node 26 and a normal user. All 1,926 tests passed. Only `cstack doctor` stands in the way. It requires macOS, and it thinks that git is missing on Linux.

Native Windows needs four large pieces of work.

1. The hook command is a POSIX shell script. Also, when Claude Code uses its PowerShell tool, no rule of the hook sees the command.
2. The test runner starts `/bin/sh` and stops the tests by process group. Neither exists on Windows.
3. About 35 to 50 test files rely on fake POSIX programs, signals or symbolic links.
4. Windows paths and line endings break `cstack measure`, the home-folder guard of `cstack publish` and the copy of the page.

So this project makes `cstack` work on Windows through WSL 2. Native Windows stays out of scope. On native Windows, `cstack` refuses clearly, so that nobody installs a hook that blocks every tool call.

## 2. Success measures

1. The maintainer runs `resolve-issue` on a small real ticket of this repository, from the Windows PC, inside WSL 2. The run goes from the install of `cstack` to the pull request, with no workaround. A comment on the epic gives the result, with the tokens and the time of the run.
2. `cstack doctor` exits with 0 inside WSL 2 on the Windows PC.
3. For every pull request, CI runs the type check, the full test suite and the build on Linux, and they pass.
4. On native Windows, `cstack doctor` and `cstack skills install` refuse with a message that names WSL 2. A test checks each refusal.

## 3. Personas

**The maintainer on the Windows PC.** The maintainer builds `cstack` and its skills. They lead the agents like a CTO, without micromanaging them. They are moving to a Windows PC and want the same daily work as on the Mac. They open a worktree in Orca, start Claude Code and run `resolve-issue` on a GitHub ticket. On this PC they use GitHub and Orca, and not GitLab, Linear or Jira.

**Someone who tries native Windows.** This is any reader of the public repository who installs `cstack` with the npm of Windows. They need a clear refusal that tells them to use WSL 2. Without it, they could install a hook that blocks their tool calls.

## 4. User stories

### Rules for every story

- A refusal message says what happened and what to do next, in full sentences. On native Windows, it names WSL 2 and the Windows guide.
- The minimum Node version is written only in `engines.node` of `cstack/package.json`. The guide and the messages never copy that number. They say that `cstack doctor` gives it.
- No public text names an employer, a client or a work ticket.

### Milestone W1: cstack runs on Linux

#### US-1: `cstack doctor` accepts Linux and WSL 2

As the maintainer on the Windows PC, I want `cstack doctor` to accept Linux inside WSL 2, so that I can check my setup before a first run.

- AC1: On Linux, the item about the operating system passes and names Linux. When `cstack` runs inside WSL, the item also says WSL 2. On macOS, the item keeps its current behaviour.
- AC2: On Linux, the git item runs `git --version` without `xcode-select`. A git at `/usr/bin/git` counts as present.
- AC3: On Linux, the install hint of each missing tool fits Linux. No Linux hint names Homebrew or `xcode-select`.
- AC4: Tests cover the Linux case and the macOS case of each changed item, with a faked platform.

#### US-2: CI and the release run on Linux

As the maintainer, I want CI to check every pull request on Linux, so that a change that breaks Linux cannot merge.

- AC1: The CI workflow runs on `ubuntu-latest`. It runs `npm ci`, the type check, the full test suite, the build and `node dist/bin.js --version`, as today.
- AC2: The CI workflow has no macOS job any more. Section 10 records this choice.
- AC3: The release workflow runs on `ubuntu-latest`. It still checks the tag, runs the tests, packs the tarball and creates the release.
- AC4: A test shows that the rule of `strictHomePaths` finds a Windows home folder seen from WSL, such as `/mnt/c/Users/<name>/notes.md`.

#### US-3: `cstack` refuses native Windows

As someone who tries `cstack` on native Windows, I want `cstack` to refuse clearly and point to WSL 2, so that I do not install a hook that blocks my tool calls.

- AC1: On native Windows, `cstack skills install` refuses before it writes anything. Its message says that `cstack` runs on Windows only inside WSL 2, and it names the Windows guide.
- AC2: On native Windows, the operating-system item of `cstack doctor` fails with the same advice. So `cstack doctor` exits with 1.
- AC3: Tests cover both refusals with a faked platform.
- AC4: ADR-COW-A records the choice of WSL 2 over native Windows. It also records when native Windows could start later.
- AC (negative): On native Windows, `cstack skills install` writes nothing under the home folder. It installs no skill and no hook, and it adds no permission rule to the settings of Claude Code.

#### US-4: The Windows PC is set up once with the current release

As the maintainer, I want to set up the Windows PC with the current release before the code changes, so that the guide and the code fix what really blocks.

- AC1: The maintainer installs WSL 2. Inside WSL, they install Node, git, gh, Claude Code and `cstack` 0.9.0 from its release. Then they run `cstack skills install`.
- AC2: They clone this repository inside the file system of WSL and open it in Orca with a WSL terminal. They check that Orca creates a worktree there, and that the setup script of `orca.yaml` runs `npm ci` inside WSL.
- AC3: They start Claude Code from that terminal. They check that Claude Code sees the skills and runs the hook. `cstack doctor` is expected to fail on the operating system and on git until US-1 ships.
- AC4: A comment on the ticket lists each step that worked and each blocker. Each blocker either goes into the guide of US-5 or becomes a new ticket of W1.

This story is manual work. The maintainer does it on the PC, outside a `resolve-issue` run.

### Milestone W2: Install, release and prove on Windows

#### US-5: A guide installs `cstack` on Windows through WSL 2

As the maintainer, and as any reader on Windows, I want one guide that installs everything in order, so that a new Windows PC works in one pass.

- AC1: A new page, `docs/guide/windows.md`, covers each step in order. The steps are WSL 2, Node, git, gh, Claude Code, `cstack`, `cstack skills install`, Orca with a WSL terminal, and the clone of the repository.
- AC2: The guide tells the reader to clone inside the file system of WSL, with the git of Linux, and never under `/mnt/c`. It says why in one sentence.
- AC3: The guide tells the reader to start Claude Code from a WSL terminal, never from the Windows app or from PowerShell. It says why.
- AC4: The guide says that `cstack` runs the test commands of `.cstack/settings.json` with `/bin/sh`. On Ubuntu, `/bin/sh` is `dash`, so these commands must use plain POSIX shell.
- AC5: The README says that `cstack` runs on macOS and Linux, and on Windows inside WSL 2. Its list of requirements gives the Linux hints next to the macOS ones, and it links the guide.
- AC6: The line of `CLAUDE.md` about `sed` covers both systems. The BSD `sed` of macOS needs `sed -i ''`, and the GNU `sed` of Linux needs `sed -i`.
- AC7: The guide uses the notes of US-4. The run of US-6 follows it step by step.

#### US-6: Release 0.10.0 and prove the use case on the Windows PC

As the maintainer, I want to install the new release on the Windows PC and run `resolve-issue` on a real ticket, so that I know that I can work from that PC.

- AC1: Version 0.10.0 is released. The release notes say that `cstack` now runs on Linux and on Windows through WSL 2, and that it refuses native Windows. They link the Windows guide.
- AC2: The maintainer installs 0.10.0 inside WSL 2 on the PC, from the release, with the guide. `cstack doctor` exits with 0.
- AC3: They pick a small real ticket of this repository once the release is out. They run `resolve-issue` on it from a WSL terminal of Orca.
- AC4: The run reaches the pull request with no workaround.
- AC5: A comment on the epic gives the result. It gives the tokens and the time of the run, and it describes in words each problem met. Each problem becomes a ticket.

## 5. Scope

**In scope:**

1. `cstack doctor` on Linux and inside WSL 2 (US-1).
2. CI and the release workflow on Linux, without the macOS job (US-2).
3. A test that the rule of `strictHomePaths` finds a Windows home folder seen from WSL (US-2).
4. The refusal of native Windows by `cstack doctor` and `cstack skills install`, and ADR-COW-A (US-3).
5. A manual setup trial on the Windows PC with 0.9.0 (US-4).
6. The Windows guide, the README and the `sed` line of `CLAUDE.md` (US-5).
7. Version 0.10.0 and the proof run on a real ticket (US-6).

**Out of scope:**

1. Native Windows. This covers the hook command, the PowerShell tool, the test runner, the process groups, the forms of Windows paths, the line endings and about 35 to 50 test files. It becomes a later project only if WSL 2 is not enough. ADR-COW-A gives the condition.
2. GitLab, Linear and Jira inside WSL 2. The code is the same as on macOS, but this project tests only GitHub, which the maintainer uses.
3. The comparison ticket of the private sandbox, and any comparison of tokens and time with the Mac. The maintainer chose a small real ticket.
4. WSL 1. Claude Code points its users to WSL 2.
5. A repository on the Windows disk, under `/mnt/c`. The guide says to clone inside WSL, and `cstack doctor` does not check it.
6. The macOS CI job, which the maintainer chose to drop.
7. Tests on other Linux distributions. CI uses Ubuntu, which is also the default system of WSL 2.

## 6. Milestones and sequencing

**W1, cstack runs on Linux.** It carries US-1 to US-4, and it is the foundation. US-1, US-2 and US-3 change code, and they can start at once. US-1 and US-3 both change `cstack/src/doctor/requirements.ts`, so their tickets touch the same file. The ticket of US-3 writes ADR-COW-A. US-4 is manual work on the PC. It starts at once, with 0.9.0, in parallel with the code. Each of its blockers can add a ticket to W1.

**W2, install, release and prove on Windows.** It carries US-5 and US-6. It starts when W1 has merged. The guide of US-5 needs the notes of US-4 and the messages of US-1 and US-3. The release of US-6 needs the guide, because the release notes link it. The proof run comes last.

## 7. Where things are today and technical context

The line numbers below come from commit `f21832e4` of 2026-12-22.

**`cstack doctor`.** `cstack/src/doctor/requirements.ts` lists the items that `cstack doctor` checks.

- The operating-system item is at lines 144 to 151. It runs `sw_vers` and says "cstack runs only on macOS."
- The git item is at lines 102 to 116. It runs `xcode-select -p`. When that fails and git sits at `/usr/bin/git`, the item reports git as missing. That is right on a Mac without its developer tools. It is wrong on Linux, where git usually sits at `/usr/bin/git`.
- The hint of the forge client, at lines 24 and 25, names Homebrew. The hint of Claude Code, at line 161, uses the install script, which also works on Linux.
- Orca is an optional item, at lines 164 to 167.

**`cstack skills install`.** `cstack/src/commands/skills.ts` installs the skills, the hook and a permission rule in the settings of Claude Code. At line 151, it already refuses to run under `sudo`. The refusal of native Windows can sit next to that check.

**The hook command.** `cstack/skills/resolve-issue/hooks/hooks.json` holds the hook command, and line 9 is a POSIX shell script. Without Git Bash, Claude Code on Windows runs hook commands in PowerShell, where this script fails. The hook blocks the call when it fails. This is why `cstack` must refuse native Windows before it installs anything.

**CI and release.** `.github/workflows/ci.yml` runs its one job on `macos-latest`, at line 18. `.github/workflows/release.yml` runs on `macos-latest`, at line 13. Both set up Node with `node-version: lts/*`.

**The test commands.** At line 138, `cstack/src/test-run.ts` runs the test commands of `.cstack/settings.json` with `/bin/sh -c`. On Ubuntu, `/bin/sh` is `dash`, which has no bash extensions. The test commands of this repository use only POSIX shell.

**Home folders.** At line 9, `cstack/src/publish/home-paths.ts` holds the rule of `strictHomePaths`. It finds `/home/<name>` and `/Users/<name>` anywhere in a text. So it also finds `/mnt/c/Users/<name>`, the Windows home folder seen from WSL. This repository turned `strictHomePaths` on with #330.

**Orca.** At lines 6 and 7, `cstack/src/orca/call.ts` runs the program that `ORCA_CLI_COMMAND` names, or `orca` when the variable is empty. Orca sets this variable in the WSL terminals that it starts. `cstack` calls Orca only for the Linear and Jira trackers, so a GitHub run never calls it. `orca.yaml` declares the setup script of a new workspace, `cd cstack && npm ci`.

**Documentation.** `README.md` says at line 7 and at lines 24 to 28 that `cstack` runs only on macOS. It gives Homebrew and `xcode-select` hints. `docs/guide/` holds five guides: commands, guards, orca, settings and upgrade. Line 36 of `CLAUDE.md` describes the BSD `sed` of the maintainer's Mac.

**What the Claude Code documentation says, read on 2026-12-22.**

- Claude Code supports native Windows, WSL 2 and WSL 1. Sandboxing works only in WSL 2.
- Inside WSL, you install Claude Code with the Linux command, and you need no Git for Windows.
- On native Windows, the user folder of Claude Code is `%USERPROFILE%\.claude`. It is a different folder from the `~/.claude` of WSL, so skills installed on one side are not seen on the other.
- On native Windows, a hook must match `PowerShell` next to `Bash` to see shell commands.

The run state does not change. No setting is added. Nothing needs a migration.

## 8. Design briefs

No design surface: command-line tool and prose only.

## 9. Open questions and ADR candidates

1. **Orca with a repository inside WSL.** Orca runs on the Windows side, while the repository and its worktrees live inside WSL. Nobody has checked yet that Orca creates a worktree there and runs `npm ci` inside WSL. If it does not, the proof run fails late, after the release. The recommendation is the setup trial of US-4, at the very start, in parallel with the code.
2. **Where the repository lives.** On the Windows disk, under `/mnt/c`, git and npm are much slower. Also, if Git for Windows clones the repository, it converts the line endings, which breaks the copy of the page and the temporary patches. The recommendation is one sentence in the guide, and no check in `cstack doctor` for now.
3. **Which side starts Claude Code.** Claude Code started on the Windows side has its own `.claude` folder, without the skills and the hook of WSL. A run started there would have no guard. The recommendation is one sentence in the guide. The refusal of US-3 covers the rest.
4. **macOS without CI.** After US-2, only `cstack publish` checks macOS, when the maintainer pushes from the Mac. Section 10 records the choice.
5. **The `sed` line of the conventions file.** `CLAUDE.md` tells agents to use `sed -i ''`, which fails with the GNU `sed` of WSL. US-5 rewrites this line for both systems.

The other lenses have little to report. The home-folder guard already covers the paths of WSL, and US-2 adds a test for it. Inside WSL, the hook and the tests run as on Linux, so they cost no extra time. Linux machines of GitHub cost nothing for a public repository, and they usually start faster than macOS machines. Every change is easy to undo. The macOS job can come back in one line.

**ADR candidates.**

- **[ADR-COW-A, "Windows through WSL 2, not native Windows"](../decisions/ADR-COW-A-windows-through-wsl-2.md)**, written in W1 by the ticket of US-3. It records the audit of 2026-12-22, the four pieces of work of native Windows and the choice of WSL 2. It also records when native Windows could start. One case is that the maintainer cannot use WSL 2 on the PC. Another is that a user asks for it with a real need.

## 10. Challenged choices

**CI without macOS.** The agent recommended a Linux job next to the macOS job on every pull request, so that both platforms stay protected. The maintainer chose Linux only, and gave no reason during the design. On the same morning, a macOS job of #330 waited fifteen minutes for a machine, and GitHub cancelled it.

**Native Windows or WSL 2.** The agent recommended WSL 2 first, because the maintainer asked for `cstack` to be at least usable on Windows. WSL 2 gives a working PC in a few days. Native Windows needs several milestones. The maintainer agreed.

**Dropped stories.**

- A run of the comparison ticket on the PC, to compare tokens and time with the Mac. The maintainer chose a small real ticket, because the comparison ticket lives on GitLab and in the private sandbox.
- A check in `cstack doctor` that warns when the repository sits under `/mnt/c`. The agent kept it to one sentence of the guide, to keep the project small.

## 11. Glossary

- **WSL 2** (Windows Subsystem for Linux, version 2) is a Linux system that runs inside Windows, with its own file system. Claude Code supports it officially.
- **Native Windows** means running `cstack` and Claude Code directly in Windows, outside WSL, with Git Bash or PowerShell.
- **Git Bash** is the small POSIX shell that comes with Git for Windows.
- **The Windows PC** is the maintainer's new machine.
- **The hook** is the check that Claude Code runs before each tool call during a run. It calls `cstack hook pre-tool-use`, which can refuse the call.
- **The audit** is the list of everything in the code of `cstack` that assumes macOS or Linux. An agent made it on 2026-12-22.
- **The setup trial** is the manual work of US-4. The maintainer installs everything once on the Windows PC, with the current release, to find the blockers.
- **The proof run** is the run of `resolve-issue` of US-6, on a real ticket, from the Windows PC.
- **A workaround** is any step outside the guide and the skill, such as a hand edit of a run file, or a command that the guide does not name.
