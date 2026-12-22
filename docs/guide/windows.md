# Install cstack on Windows through WSL 2

This page takes you from a fresh Windows PC to a PC where `cstack doctor` exits with 0. WSL 2 (Windows Subsystem for Linux, version 2) is a Linux system that runs inside Windows. You install `cstack` and every tool that it requires inside this Linux system. Only Orca, which is optional, goes on the Windows side.

`cstack` does not run directly in Windows. There, `cstack doctor` and `cstack skills install` both print this message and exit with 1.

```
cstack runs on Windows only inside WSL 2. Install WSL 2, then install cstack inside it. The guide https://github.com/gambitl/claude-code-stack/blob/main/docs/guide/windows.md explains each step.
```

[The decision record about Windows](../decisions/ADR-COW-A-windows-through-wsl-2.md) explains why. WSL 1, the older version of WSL, is not supported either.

Linux support starts with `cstack` 0.10.0, which is not released yet. `cstack doctor` 0.9.0 fails on Linux.

## How to read this page

Follow the steps in order. Each step says where you type the commands: in PowerShell, which is the command shell of Windows, or in the Ubuntu terminal.

A real install on a PC, on 2026-12-22, tested many steps of this page. The other steps were not part of that install. Each one starts with the bold words **Not tested yet.** and links the documentation that it comes from.

## 1. Install WSL 2

**Not tested yet.** Open PowerShell as administrator. Run this command, then restart Windows. It installs WSL 2 with Ubuntu, a common Linux system. The [install page of WSL](https://learn.microsoft.com/en-us/windows/wsl/install) describes it.

```powershell
wsl --install
```

If your PC already has WSL with an old Ubuntu, you can keep it and add a new one next to it. Run this command in PowerShell.

```powershell
wsl --install Ubuntu-26.04
```

**Not tested yet.** The first time Ubuntu starts, it asks you for a user name and a password. Create this normal user. Do not work as `root`, which is the administrator account of Linux. `cstack skills install` refuses to run as `root` and prints `Run cstack skills install without sudo.`. So an Ubuntu that has only the `root` user does not work. [The setup page of WSL](https://learn.microsoft.com/en-us/windows/wsl/setup/environment#set-up-your-linux-username-and-password) describes this step.

**Not tested yet.** Check which version of WSL your Ubuntu uses. Run this command in PowerShell. The column `VERSION` must show `2`. Check it here, because `cstack doctor` also says "WSL 2" inside WSL 1. The [basic commands of WSL](https://learn.microsoft.com/en-us/windows/wsl/basic-commands) describe it.

```powershell
wsl -l -v
```

**Not tested yet.** If the column shows `1`, run this command, where `<name>` is the name in the first column. The [basic commands of WSL](https://learn.microsoft.com/en-us/windows/wsl/basic-commands) describe it.

```powershell
wsl --set-version <name> 2
```

Now restart Ubuntu, even if everything seems to work. Run this command in PowerShell, with the same name, then open Ubuntu again.

```powershell
wsl --terminate <name>
```

Until this restart, Windows can still write into Ubuntu as `root`. Later, Orca then fails to create its first worktree, as [step 7](#7-open-the-repository-in-orca) shows.

**Not tested yet.** In the Ubuntu terminal, check that you are not `root`. The command must print your user name. The [basic commands of WSL](https://learn.microsoft.com/en-us/windows/wsl/basic-commands) describe it.

```sh
whoami
```

The restart can print this warning. It blocked none of the steps of this page.

```
wsl: Failed to start the systemd user session for '<user>'. See journalctl for more details.
```

## 2. Install git, curl and Node

Type the commands of this step in the Ubuntu terminal.

**Not tested yet.** Install git and curl, a tool that downloads files. The [Ubuntu page about packages](https://documentation.ubuntu.com/server/how-to/software/package-management/) describes these commands.

```sh
sudo apt update
sudo apt install -y git curl
```

The Node package of Ubuntu is too old for `cstack`. So install Node from NodeSource, a company that publishes newer Node packages for Ubuntu.

**Not tested yet.** The install on the PC used NodeSource, but these exact commands were not recorded. They install the current long-term support release of Node. The [instructions of NodeSource](https://github.com/nodesource/distributions/blob/master/DEV_README.md#using-ubuntu-nodejs-lts) give them.

```sh
curl -fsSL https://deb.nodesource.com/setup_lts.x -o nodesource_setup.sh
sudo -E bash nodesource_setup.sh
sudo apt install -y nodejs
```

**Not tested yet.** Give git your name and your email address, because a run makes commits. [The first-time setup of git](https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup) describes it.

```sh
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

## 3. Install gh

`gh` is the command-line tool of GitHub. Do not keep the `gh` package of Ubuntu. The people who maintain `gh` say that the versions `2.45.x` and `2.46.x` of Linux distributions, such as Ubuntu, are broken. `cstack` uses `gh` to change labels and pull requests.

**Not tested yet.** Install `gh` from the package repository of GitHub. Copy the block of commands of the [Debian and Ubuntu section of the install page of gh](https://github.com/cli/cli/blob/trunk/docs/install_linux.md#debian) into the Ubuntu terminal. The same block replaces the `gh` package of Ubuntu if you already have it.

**Not tested yet.** Check the version that you got. It must be newer than `2.46`. The [manual of gh](https://cli.github.com/manual/) describes `gh`.

```sh
gh --version
```

Then log in to your GitHub account. Answer yes when `gh` asks to set up git with your GitHub credentials.

```sh
gh auth login
```

## 4. Install Claude Code

In the Ubuntu terminal, install Claude Code with its Linux command.

```sh
curl -fsSL https://claude.ai/install.sh | bash
```

Open a new Ubuntu terminal, then run `claude` once and log in.

## 5. Install cstack

Type the commands of this step in the Ubuntu terminal. First, tell npm to install global packages in your own folder. Do this once.

```sh
npm config set prefix "$HOME/.local"
```

Without this command, `npm install -g` tries to write into a folder that belongs to `root`. It then fails with this error.

```
Error: EACCES: permission denied, mkdir '/usr/lib/node_modules/@gambitl'
```

Do not run the install with `sudo` to get past it. Look up the latest version on the [releases page](https://github.com/gambitl/claude-code-stack/releases). It must be 0.10.0 or later, which is not released yet. Then run this command, and replace `<version>` with that version.

```sh
npm install -g https://github.com/gambitl/claude-code-stack/releases/download/v<version>/gambitl-cstack-<version>.tgz
```

Open a new Ubuntu terminal. Ubuntu adds `~/.local/bin`, where the `cstack` command now is, to your `PATH` when a terminal starts. Then install the skills.

```sh
cstack skills install --add-permission
```

The option `--add-permission` lets Claude run `cstack` commands without asking you each time. [Install cstack](../../README.md#install-cstack) in the README says more about these commands.

**Not tested yet.** Check your install. Every required item must pass, and the command must exit with 0. [The commands](commands.md#cstack-doctor) page describes `cstack doctor`.

```sh
cstack doctor
```

## 6. Clone your repository

Type the commands of this step in the Ubuntu terminal. Clone your repository inside the file system of Ubuntu, such as in `~/code`, with the git of Linux. Never clone it under `/mnt/c`, which is your Windows disk. git and npm are slow there, and Git for Windows converts the line endings.

```sh
mkdir -p ~/code
cd ~/code
git clone https://github.com/<owner>/<repository>.git
```

## 7. Open the repository in Orca

Orca is a desktop app that runs several coding agents side by side. Like the rest of Orca, this step is optional. [Use cstack with Orca](orca.md) says what Orca adds.

**Not tested yet.** Install Orca on Windows, not inside Ubuntu. Download it from the [releases page of Orca](https://github.com/stablyai/orca/releases).

In Orca, add your repository through its Windows path to Ubuntu. Replace the parts between `<` and `>`.

```
\\wsl.localhost\<name>\home\<user>\code\<repository>
```

Then open a terminal in Orca. For a repository on this path, the terminal runs in Ubuntu as your normal user. Orca creates its worktrees in `~/orca/workspaces`, inside Ubuntu. When the repository has an `orca.yaml` setup script, it runs in Ubuntu too.

If you skipped the restart of step 1, Orca can fail to create its first worktree with this error.

```
fatal: could not create leading directories of '/home/<user>/orca/workspaces/<repository>/<worktree>/.git': Permission denied
```

The cause is that the folder `~/orca` belongs to `root`. Restart Ubuntu with `wsl --terminate <name>` in PowerShell.

**Not tested yet.** Then give the folder back to your user in the Ubuntu terminal. The [manual of chown](https://www.gnu.org/software/coreutils/manual/html_node/chown-invocation.html) describes this command.

```sh
sudo chown -R "$USER:" ~/orca
```

**Not tested yet.** Orca can also run Ubuntu as a "WSL host", and it may offer this when you add the repository. You do not need it for this page. The [page of Orca about WSL hosts](https://github.com/stablyai/orca/blob/main/docs/site/content/docs/wsl-hosts.mdx) describes it.

## 8. Start Claude Code and check

Start Claude Code from a terminal of Ubuntu, such as the Orca terminal of step 7. Never start it from the Windows app or from PowerShell. Claude Code on the Windows side has its own `.claude` folder, so it does not see the skills and the hook that you installed in Ubuntu.

```sh
cd ~/code/<repository>
claude
```

Claude Code now lists the skill `resolve-issue`. Type `/` to see it. [Prepare a repository](../../README.md#prepare-a-repository) and [Resolve your first ticket](../../README.md#resolve-your-first-ticket) in the README say what to do next.

## Write the test commands for `/bin/sh`

`cstack` runs the test commands of `.cstack/settings.json` with `/bin/sh`. On Ubuntu, `/bin/sh` is `dash`, a small shell, and not `bash`. So write these commands in plain POSIX shell, the common base of Unix shells. For example, `dash` does not know `source`. A command that starts with `source .env && npm test` fails there. Write `. ./.env && npm test` instead. [The settings file](settings.md#testcommands) describes these commands.

## If you installed cstack directly in Windows before

`cstack` 0.9.0 and older versions could install their skills directly in Windows. A newer version refuses to run there, but it does not remove that old install. The hook of the old install stays in your Windows user folder.

**Not tested yet.** Delete the folder `resolve-issue` there. Run this command in PowerShell. The [manual of Remove-Item](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/remove-item) describes this command.

```powershell
Remove-Item -Recurse "$env:USERPROFILE\.claude\skills\resolve-issue"
```
