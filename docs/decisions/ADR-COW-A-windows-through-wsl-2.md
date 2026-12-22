# ADR-COW-A: Windows through WSL 2, not native Windows

Status: accepted, 2026-12-22.
Ticket: https://github.com/gambitl/claude-code-stack/issues/338
Epic: https://github.com/gambitl/claude-code-stack/issues/333

## Context

The maintainer is moving to a Windows PC. They need to run `resolve-issue` on their tickets from that PC. Until now, `cstack` has run only on macOS. The specification of this project is [`docs/projects/cstack-on-windows.md`](../projects/cstack-on-windows.md).

Windows offers two ways to run `cstack`. WSL 2 is a Linux system that runs inside Windows, and Claude Code supports it officially. Native Windows means running `cstack` directly in Windows, with Git Bash or PowerShell.

An audit of the code on 2026-12-22 compared the two ways. Inside WSL 2, `cstack` runs as on Linux. On that day, the full test suite passed on Linux, in a Debian container. Only `cstack doctor` stood in the way, because it required macOS and it reported git as missing on Linux.

Native Windows needs four large pieces of work.

1. The hook command is a POSIX shell script. Also, when Claude Code uses its PowerShell tool, no rule of the hook sees the command.
2. The test runner starts `/bin/sh` and stops the tests by process group. Neither exists on Windows.
3. About 35 to 50 test files rely on fake POSIX programs, signals or symbolic links.
4. Windows paths and line endings break `cstack measure`, the home-folder guard of `cstack publish` and the copy of the page.

## Options

1. Support WSL 2 only. It gives a working PC in a few days. A person on Windows has to install WSL 2 first.
2. Support native Windows. A person on Windows needs no Linux system. It takes several milestones of work.

## Decision

We use option 1. `cstack` runs on Windows only inside WSL 2. The maintainer agreed to this choice on 2026-12-22.

On native Windows, `cstack doctor` and `cstack skills install` refuse with a message that names WSL 2. `cstack skills install` writes nothing there. Without this refusal, it could install a hook that fails and blocks every tool call.

## Consequences

Native Windows is out of scope. It becomes a later project only if WSL 2 is not enough. Two cases could start it:

- the maintainer cannot use WSL 2 on the Windows PC,
- a user asks for native Windows with a real need.

That project would start with the four pieces of work above.
