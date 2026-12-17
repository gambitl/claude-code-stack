# ADR-ART-A: The page replaces the plan file

Status: accepted, 2026-12-16. It replaces [ADR-PTP-B](ADR-PTP-B-plan-format-version-4.md).
Ticket: https://github.com/gambitl/claude-code-stack/issues/253
Epic: https://github.com/gambitl/claude-code-stack/issues/245
Specification: [`docs/projects/agents-run-the-ticket.md`](../projects/agents-run-the-ticket.md)

## Context

The plan file of [ADR-PTP-B](ADR-PTP-B-plan-format-version-4.md) is a long file with a strict format. The lead session writes it, and `cstack` reads every part of it. The maintainer reads the plan file to approve a ticket, and it is too long to read well.

This project replaces the plan file with a short page. The page is for the maintainer to read. `cstack` only needs a few facts from it, so `cstack` should read only those parts and leave the rest free.

The page also needs pictures, such as a diagram or a sketch. A picture cannot live inside a markdown file in a safe way, so each picture needs a place of its own.

Other tickets code against this record. One builds the page reader, and one builds `cstack page save`. One builds the HTML file, and one checks the sources of the facts. This record is the contract between them, so each point is written down.

## Decision

### The page

The page is a short markdown page that the lead session writes. `cstack` reads only three fixed places. They are `## Sourced facts`, `## Decisions taken alone` and `## Pull request`. Each place has its own form. The rest of the page is free text, and `cstack` never reads it.

The headings of the three places stay in English in every language of the page. A heading inside a code block does not count. The page carries no format line. When a later ticket changes a fixed place, it moves the format of the run state instead.

The page has no size limit, and `cstack page save` sets none.

### The form of a source

Each sourced fact names its source. A source has three forms. The first is a file and a line, with the quoted text of that line. The second is `the ticket <key>`, where the key is one word. The third is `the user, on <YYYY-MM-DD>`.

`cstack page save` checks the form of each fact, but not its source. The ticket #262 checks the sources at the end of the check phase, with `pageFactProblems()`.

### The visuals

A visual is an SVG file or a small HTML file next to the page. The page names it with a line `![<title>](<file name>)`. The file name is a plain name, with no folder in it.

The HTML file of #255 escapes all text. It shows each SVG file as an image, and it shows each sketch in a frame that cannot run a script. It carries a policy that forbids every script and every network access. It shows only the visuals that the page reader returns, from `<run folder>/page/`. It treats every other image syntax of markdown as text, such as a reference-style image. It never opens a path that the page reader did not check.

### The HTML file

The command `cstack page html` builds the HTML file in `<run folder>/page.html`. The CTO review of #255 set its rules on 2026-12-15. The file holds everything it shows. Each SVG goes in as a `data:` address inside `<img>`. Each sketch goes in through the `srcdoc` attribute of a frame with `sandbox=""`, so it cannot run a script. A frame that loaded a separate file with `src` would not inherit the Content Security Policy of the page, and a sketch could then load fonts or images from the network. The policy is a `<meta>` tag, and it is the first element of `<head>`, because a browser applies such a policy only to the parts of the page that come after it. It forbids every script and every network access, and it allows only the style inside the file and the images of `data:` addresses. The converter escapes first and adds tags second. One function escapes every text and every attribute value, the sketch inside `srcdoc` included. The converter never copies a tag or an attribute from the page, and only `https://` links stay links. The file shows a visual only on the line where the page reader found it.

### The copy of the page in the repository

The maintainer decided on 2026-12-17 that `cstack publish` keeps a copy of the page in the repository. The page lives in the run folder, and git never commits that folder, so the page would otherwise be lost when the run ends. This decision reverses AC8 of US-1 in [`docs/projects/agents-run-the-ticket.md`](../projects/agents-run-the-ticket.md). The ticket is #318.

Each time `cstack publish` runs, it builds the HTML file from the stored page and the run state, and it writes it to `docs/plans/<YYYY-MM-DD>-<ticket id>-<slug>.html`. The ticket id is the ticket key without its `#`. The slug comes from the title of the pull request. When the branch already added a copy for this ticket since its target branch, `cstack publish` writes over that file and keeps its name.

It commits the file with a `docs` commit, only when the content changed, and then it pushes as usual. It does the same with `--checks-only`, without the push. It writes the copy after every check has passed and just before the push, so a refusal never leaves a copy behind.

The copy is the same HTML file as the one of `cstack page html`, with the same safety rules. It holds no link to the pull request, because the link exists only after the first push and would force a second commit. `cstack publish` refuses to go on when the page, a visual or the reason of the line "no new behaviour" holds the path of the home folder of the current user. It finds the same forms of that folder as the check of the commits of the push.

The maintainer decided on 2026-12-17 that the stricter rule depends on each repository. A repository turns it on with the setting `strictHomePaths` of `.cstack/settings.json`, which is off by default. With it, `cstack publish` refuses every home folder path, except the sample names `user`, `someone` and `runner`. This is the rule of the public text test of this repository, which reads every file under `docs/plans/`, and both use the same function. Without the setting, a page in another repository can quote a path such as `/home/node/app`. This repository asks for the strict rule. The maintainer adds the setting to its settings file once version 0.9.0 is installed, because an older `cstack` refuses a key that it does not know. Until then, the public text test still refuses such a path in CI.

### Where the page lives

The page and its visuals live in `<run folder>/page/`. They change only through `cstack page save`. This command writes only in that folder, and it writes each file through a temporary file and a rename.

Two saves of one run wait for each other through a lock.

### The draft of the lead session

Each run writes the draft of its page in a folder of its own, inside the temporary folder of the system. The folder is named after the run. So the draft never shows in `git status`. Two runs on the same machine would otherwise share one folder and save each other's visuals without an error.

### What happens to the plan file

The plan file stays in use until #263 removes it. The copy of the page above is a file of another kind, and it never replaces an existing plan. [ADR-PTP-B](ADR-PTP-B-plan-format-version-4.md) is replaced from today, but its format still runs the existing tickets.

## Reasons

A short page is easier for the maintainer to read than a long file. Three fixed places give `cstack` what it needs and ask the lead session for nothing more.

A visual is a separate file because a markdown file cannot hold a picture safely. A plain file name keeps every visual inside the run folder, so a name can never lead out of it. The HTML file shows a visual only from the list that the page reader returns, and it runs no script. So a page or a sketch cannot act on the maintainer's machine.

A temporary file and a rename mean that a reader never sees half a file. The lock stops two saves from mixing their files.

The check of the sources comes later, at the end of the check phase, because only then do the files and the tickets that a source names have their final form.

## Consequences

Tickets #255 to #259 build on the page reader, so they read the page the same way. The ticket #263 removes the plan file and its reader. The ticket #262 checks the sources.

A change of a fixed place later moves the format of the run state, so the page itself needs no version.
