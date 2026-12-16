# Plan: #255 — A1-4: Lay out the page and its visuals as one HTML file

Format: cstack-plan/4
Written by: cstack 0.7.0
Date: 2026-12-16
Ticket: https://github.com/gambitl/claude-code-stack/issues/255
Tracker: GitHub
Documentation tool: the `docs/` folder of this repository (specification page `docs/projects/agents-run-the-ticket.md`), ADRs in `docs/decisions/`
Branch: gambitl/page-html
Target branch: main
Conversation language: French
Status: ready for review
Approved at: 2026-12-16T15:01:23+01:00
Ready for review at: 2026-12-16T15:30:47+01:00

<!-- The header keys come in this order and cannot be reordered. Allowed values of Status: draft, waiting for answers, questions answered, approved, in progress, review, ready for review. Written by holds "not yet" until cstack registers this file and writes its own version there. Approved at and Ready for review at hold "not yet" or a time such as 2026-11-17T14:32:05+01:00. cstack writes both, so do not edit them by hand. -->

<!-- This file has two parts. The sections before "History" are the working part: they say what to build and what was decided, and each helper reads only the sections its prompt names. "History" keeps how the decisions were reached. Helpers skip it unless their prompt says otherwise. The level-2 headings are fixed: no other level-2 heading is allowed. -->

## Ticket

### Why this matters (plain language)

**In plain terms:** Turn the page of a run into one web page file that the maintainer opens in a browser, safely, even when someone else wrote the ticket.

- **What the title means**: The page is the short text that replaces the plan file. It is written in markdown, a plain text format with light marks for headings and lists. Its visuals are the pictures that go with it. A chart or a diagram is an SVG file, a picture format written as text, and the sketch of a screen is a small web page. HTML is the language of web pages. To lay out the page is to turn its marks into a readable web page, without changing its words.
- **Why we are doing it**: The maintainer reads the page when a run stops and at the end of a run. The page often quotes a ticket, and the author of a ticket can hide a script in its text. A web page that ran such a script would act on the maintainer's machine. So the file must show every text as plain text and run nothing.
- **For the user**: The maintainer opens one file and sees first what needs them, such as the question that waits or the decisions that the agents took alone. The file works without a network connection.

**Goal.** This ticket adds the command `cstack page html`, which builds one HTML file from the stored page, its visuals and the run state, and prints the path of that file. Greenfield: nothing lays out a page yet.

### Where things are today (read first)

* **The page**: #253 stores it in `<run folder>/page/page.md`, with each visual next to it under its own name. Its reader gives the three fixed places, which are the sourced facts with their sources, the decisions taken alone, and the text of the pull request. A visual is a line `![<title>](<name>.svg)` or `![<title>](<name>.html)`.
* **The run state**: #254 adds to `state.json` a list of stops. Each stop has its topic and its question, the moment of the CTO advisor when it comes from a verdict, and its answer once there is one. #254 also adds the verdicts, and the line "no new behaviour" with its reason. ADR-ART-B, which #252 writes, describes these records. #252 also adds the run lookup and the option `--run <name>`. The link of the pull request stays in `publish.json`, in the field `pullRequest` of `PublishRecord` (`cstack/src/run-state.ts` line 86).
* **The four states**: section 8 of `docs/projects/agents-run-the-ticket.md` (lines 247-254) describes the stop before the code, the delivery, the delivery with a missed stop, and the blocked ticket. When no decision was taken alone, the delivery says so in one sentence (254). The section gives no state for a stop of the builder during the build.
* **The rules of the HTML file**: US-1 AC4, AC5 and its first negative criterion set the rules of the file. After the specification, the maintainer chose three browser mechanisms. An SVG is shown as an image. A sketch sits in a sandboxed frame that may not run scripts. A Content Security Policy forbids every script and every network access. A Content Security Policy is a rule at the top of a web page that tells the browser what the page may load or run.
* **No dependency**: `cstack/package.json` declares development tools only (lines 24-28), and no package that `cstack` needs at run time. The converter is written for `cstack`. No code of `cstack/src/` escapes HTML today.
* **The commands**: `cstack/src/manifest.ts` lists every command (49-220). `cstack/src/cli.ts` → `HANDLERS` (51-83) serves the group `page` that #253 adds. `cstack/test/manifest.test.ts` (113-116) counts the built commands. `cstack/test/cli.test.ts` (278-285) and `cstack/test/manifest-implemented.test.ts` (47-50) run each command with an unknown option and expect exit code 2.
* **Writing a file**: `cstack/src/run-state.ts` → `writeFileAtomic()` (146-151) writes through a temporary file and a rename.
* **Specification**: US-1 of `docs/projects/agents-run-the-ticket.md`, AC4, AC5 and the first negative criterion. US-2 AC5. US-9 AC1. Section 8.

### Scope

1. Write a small markdown converter in `cstack/src/page/markdown.ts`. It knows headings from `#` to `######`, paragraphs, lists that start with `- `, `* ` or `1. `, bold, italic and inline code. It also knows code blocks fenced with backticks or tildes, links, and the visual lines of #253. Everything else, such as a table, a quote or raw HTML, shows as plain text.
2. Escape every text before any tag is added. One function escapes `&`, `<`, `>`, `"` and `'`, for text and for the values of attributes. The converter builds tags only from the marks it knows, so no tag and no attribute comes from the page itself.
3. Keep a link only when its address starts with `https://`. Show any other link, such as `javascript:` or `file:`, as plain text.
4. Show each SVG through `<img>`, with the file as a `data:` address and the title as its `alt` text. Show each sketch through `<iframe sandbox="" srcdoc="…">`, with the sketch escaped into the attribute. The sandbox holds no `allow-` word, so the sketch cannot run a script. Its style also stays inside its frame.
5. Put the Content Security Policy in a `<meta>` tag, as the first element of `<head>`. It forbids every script and every network access. It allows only the style written inside the file and the images of `data:` addresses. Put the style of the page inside the file, and show the source of each fact in small grey text under the fact (US-2 AC5).
6. Choose the state of the page from the run state, as section 8 describes. An open stop with the topic `blocked` gives the state of a blocked ticket. An open stop that comes from the verdict after the build gives the delivery with a missed stop. Any other open stop gives the stop for a decision, before the code or during the build. With no open stop, a verdict after the build gives the delivery. In every other case, the file shows the page with no banner.
7. Put a short banner at the top of the file that names the state. For a stop, the banner gives the topic and the question that the run state holds. In the two states of a delivery, the place `## Decisions taken alone` comes right after the banner. The line "no new behaviour" and its reason come first among those decisions. When there is no decision and no such line, one sentence says that the agents took no decision alone. The link to the pull request, taken from `publish.json`, comes at the end. The rest of the page keeps its own order.
8. Add the command `cstack page html [--run <name>]`. It writes `<run folder>/page.html` through a temporary file and a rename, then prints the absolute path of that file. When no page is stored yet, it refuses with exit code 1 and names `cstack page save`. It checks its arguments before it reads git. Add it to `manifest.ts` with its usage line, add it to the group `page` of `cli.ts`, and raise the count of built commands in `manifest.test.ts` by one.
9. Add to ADR-ART-A, which #253 writes, a paragraph on the HTML file. It says that the file holds everything it shows, and it records the decisions of the CTO review below.

### Acceptance (TDD)

* `cstack/test/page/markdown.test.ts`: the paragraph `<script>alert(1)</script>` comes out as `&lt;script&gt;alert(1)&lt;/script&gt;`. This case fails first. Each mark of the subset gives its tag. A table and a quote come out as escaped text. A link to `javascript:alert(1)` comes out as text with no `href`.
* `cstack/test/page/html.test.ts`: each of the four states gives its banner, and a run with no open stop and no verdict after the build gives none. In a delivery, the decisions taken alone come first, with the line "no new behaviour" first among them. A delivery with no decision says so in one sentence. The source of a fact sits under it in small grey text. An SVG comes out as an `<img>` with a `data:image/svg+xml` address. A sketch comes out as an `<iframe>` with `sandbox=""` and `srcdoc`. The Content Security Policy is the first element of `<head>`.
* `cstack/test/page-html.test.ts`: the command prints the path of `page.html`. With no stored page, it exits with 1 and names `cstack page save`. An unknown option gives exit code 2 before git runs. A run state of version 1 gives exit code 3.
* `cstack/test/manifest.test.ts`, `cstack/test/cli.test.ts` and `cstack/test/manifest-implemented.test.ts` pass with the new command.
* The builder opens one sample file with an SVG and a sketch in a browser, with the browser tools of the harness when it has them. It checks that both visuals show, and that the console reports no blocked part of the file itself.
* `npm run typecheck` and `npm test` pass in `cstack/`.
* Negative: a page whose fact, heading, decision, pull request text and sketch each hold `<script>alert(1)</script>` gives a file with no `<script` in any letter case. Each tag shows as plain text (US-1, first negative criterion).
* Negative: the file holds no attribute whose name starts with `on`. No `<iframe>` has a `src` attribute or an `allow-` word. Every address outside the links starts with `data:`.
* Negative: `cstack/package.json` gains no package that `cstack` needs at run time.

**Size: M** · Blocked by: #253, #254 · Feeds: #262

---

### CTO review — One self-contained file, and the browser does the isolation (2026-12-15)

1. The HTML file holds everything it shows. An SVG goes in as a `data:` address inside `<img>`, and a sketch goes in through the `srcdoc` attribute of its frame. A frame that loads a separate file with `src` would not inherit the Content Security Policy of the page. A sketch could then load fonts or images from the network.
2. The policy is the first element of `<head>`. A browser applies the policy of a `<meta>` tag only to the parts of the page that come after it.
3. The converter escapes first and adds tags second. One function escapes every text and every attribute value, the sketch inside `srcdoc` included. The converter never copies a tag or an attribute from the page. Only `https://` links stay links.

### Decisions already taken upstream

The decisions block of epic #245, "Agents run the ticket" (https://github.com/gambitl/claude-code-stack/issues/245), copied word for word:

**Decisions taken on 2026-12-15.**

1. The page becomes the plan. A run no longer writes a file in `docs/plans/`, and the plans already there stay.
2. The run stops for the maintainer only for an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. It also stops for a blocked ticket. Section 11 of the specification defines each topic.
3. A shared structure is something that other tickets build on, such as a shared component, a boundary between modules, a public interface or a data schema. The run stops when a choice creates or changes one.
4. A strong security decision is about who may do what, secrets, one client's data seen by another, outside input that is run or stored, or a new outside dependency.
5. The CTO advisor decides the stops before the code. When it fails, the run stops and asks the maintainer.
6. `cstack` imposes five protections and nothing else. They are the CTO advisor before the code, the proof of the tests at the push, a review by an agent that did not write the code, the public text rules, and the check of the sourced facts.
7. A run goes through four phases guided by `cstack`. One builder organises the build, and one independent review is required.
8. Each ticket removes the plan code that it replaces. The way back is to install 0.7.0 again.
9. `main` may be half moved to the page between two merges of A2. No version is released before A3.
10. Before runs 9 and 10, the coordinator writes the list of the decisions of the comparison ticket that touch the four topics. The missed stops are counted against that list.
11. Benchmarks move to step 9 of the roadmap.
12. The maintainer decides after reading the results, with no rule written before. The agent recommended writing one rule before the runs.

**Decisions taken while cutting the tickets on 2026-12-15.**

1. A0 removes `cstack audit`, the end-to-end test of a whole run, and `cstack plan status` and `cstack plan section`, before anything is built.
2. No command reads both the plan and the page. Each ticket of A2 removes at once the plan code that it replaces.
3. Each visual of the page is a separate file. A chart or a diagram is an SVG file, and a sketch of a front-end page is a small HTML file. `cstack` builds the HTML file with its own small converter and no new runtime dependency. The browser blocks every script through images, sandboxed frames and a Content Security Policy.
4. A run takes the name of its ticket key, and the option `--plan` becomes `--run`.
5. The builder records a "no new behaviour" line in the run state, and the independent reviewer checks its reason.
6. ADR-ART-C and ADR-ART-D are written in A1 instead of A2.

The ADRs that the epic names:

- ADR-ART-A, "The page replaces the plan file": [`docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md`](../decisions/ADR-ART-A-the-page-replaces-the-plan-file.md), written by #253. This ticket adds a paragraph on the HTML file to it.
- ADR-ART-B, "What the run state holds": [`docs/decisions/ADR-ART-B-what-the-run-state-holds.md`](../decisions/ADR-ART-B-what-the-run-state-holds.md), written by #252 and #254. It describes the stops, the verdicts and the line "no new behaviour" that choose the state of the page.
- ADR-ART-C, "When a run stops for the maintainer": [`docs/decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md`](../decisions/ADR-ART-C-when-a-run-stops-for-the-maintainer.md), written by #251.
- ADR-ART-D, "The shape of a run": [`docs/decisions/ADR-ART-D-the-shape-of-a-run.md`](../decisions/ADR-ART-D-the-shape-of-a-run.md), written by #251.
- ADR-ART-E, "Results of step 3", which #266 writes in A3.

## Negative criteria

<!-- Phase questions fills this section. Write one line for each negative criterion of the ticket: "<k>. <the criterion, word for word>". The number <k> starts at 1 and has no gap. A criterion fits on one line. Write the single word "none" when the ticket has no negative criterion. Do not write "none" next to a criterion. -->

1. A link to `javascript:alert(1)` comes out as text with no `href`.
2. With no stored page, it exits with 1 and names `cstack page save`.
3. An unknown option gives exit code 2 before git runs.
4. A run state of version 1 gives exit code 3.
5. Negative: a page whose fact, heading, decision, pull request text and sketch each hold `<script>alert(1)</script>` gives a file with no `<script` in any letter case. Each tag shows as plain text (US-1, first negative criterion).
6. Negative: the file holds no attribute whose name starts with `on`. No `<iframe>` has a `src` attribute or an `allow-` word. Every address outside the links starts with `data:`.
7. Negative: `cstack/package.json` gains no package that `cstack` needs at run time.

## Dependencies

clear

## Code mapping

The line numbers below are those of `main` at commit `2cea3d47`, after the merges of #252, #275, #253 and #254.

**The stored page.** `cstack page save` stores the page as `<run folder>/page/page.md`, with each visual next to it (`cstack/src/page/store.ts`, `PAGE_FOLDER` line 6, `PAGE_FILE` line 7, `pageFolder()` line 10). It writes every visual first, then `page.md`, then removes the old visuals, so each visual that a stored page names exists. It refuses a page with any problem, so a stored page has none. `readPage(text)` in `cstack/src/page/read.ts` (28-86) returns `facts`, `decisions`, `pullRequest`, `visuals` and `problems`. A fact has `line`, `text` and a parsed `source` (`cstack/src/facts.ts`, `Fact` 9-13, `FactSource` 4-7), so the raw source string is not kept. A decision has `line` and `text`. The place `## Decisions taken alone` runs from its heading to the next heading of level 1 or 2 (lines 35, 55-56). `readVisuals()` (129-157) skips comment lines and fenced lines, strips code spans, and matches `!\[([^\]]*)\]\(([^)\s]*)\)` anywhere in a line. It keeps a name only when it matches `VISUAL_NAME` (line 26), and it keeps only the first line of a name that appears twice. So an image with a title, a reference-style image or an image inside a code span is not a visual.

**The fences.** `scan()` in `cstack/src/markdown-scan.ts` (21-67) gives the headings, the comment lines and the fenced lines. It opens a fence on any line that starts with three backticks or tildes, even when backticks follow, while CommonMark does not. The first comment on the ticket warns about this. A converter that reuses `scan()` for its fences agrees with the page reader on every line.

**The run state.** `cstack/src/run-state.ts` holds `StopRecord` (32-42), `VerdictRecord` (45-50), `NoNewBehaviourRecord` (53-56) and the optional fields `stops`, `verdicts` and `noNewBehaviour` of `RunState` (63-84). `waitingStop()` (264-266) gives the waiting stop with the lowest number. A stop that a verdict opened carries `moment`. A stop that a question opened has none. `readState()` (229-257) refuses `cstack-run/1` and any other format with a `RunStateError` of exit code 3. `writeFileAtomic()` (199-204) writes through `<path>.<pid>.tmp` and a rename.

**The pull request link.** `publish.json` holds `pullRequest` in `PublishRecord` (`cstack/src/run-state.ts`, 138-151). `readPublishRecord(folder)` in `cstack/src/publish/record.ts` (line 29) returns `undefined` when the file is missing, and throws a `RunStateError` when it cannot be read or is not JSON.

**The command pattern.** `cstack/src/commands/page-save.ts` is the model. It parses its options with `parseArgs` and `strict: true`, prints the usage line and returns 2 on a wrong command line (13, 20-28). Then it calls `locateRun(cwd, run)` (31) and ends any `RunLocationError` or `RunStateError` with `failWith()` from `cstack/src/commands/errors.ts`, which prints the message and returns its exit code. `locateRun()` in `cstack/src/run-locate.ts` (46-66) returns `root`, `run`, `folder` and `state`. The folder is absolute, because `gitFolders()` asks git for absolute paths (`run-state.ts` line 177).

**The command list.** `cstack/src/manifest.ts` lists every command in `COMMANDS` (49 onwards). The entry of `cstack page save` (134-146) uses `runCommand()` (43-47), which adds `--run`. `cstack/src/cli.ts` sends the group `page` to `dispatchSubcommand("page", ..., { save: ... })` (line 60). `dispatchSubcommand()` (115-125) prints `cstack: usage: cstack page <save>` for an unknown second word, and no test quotes that line. `cstack/test/manifest.test.ts` (112-115) expects fourteen built commands. `cstack/test/cli.test.ts` (276-296) checks that every built entry has a handler, and that an unknown flag gives exit code 2 and the usage line of the entry. `cstack/test/manifest-implemented.test.ts` (30-60) imports the file of each built entry and runs it with an unknown flag.

**The README.** `README.md` line 81 says "`cstack` has fourteen commands.", and line 90 describes `cstack page save`. `cstack/test/readme-removed-commands.test.ts` (13-15) expects that sentence word for word. #253 updated both in its own documentation commit `67b44715`. No guide and no skill names a `cstack page` command yet.

**The tests to copy.** `cstack/test/page-save.test.ts` builds a temporary git repository, calls `createRun()` with the fixture plan `fixtures/plans/approved.md`, and stores a page through `pageSave()` (11-55). It tests a run of `cstack-run/1` (137-147) and an unknown option outside a git repository (149-159). `cstack/test/page/read.test.ts` and `cstack/test/page/check.test.ts` hold the tests of the page modules.

**Patterns to follow.** A command prints through `io` and returns its exit code, and no code calls `process.exit()` (ADR-SIC-H). A command checks its arguments before it reads git. Each module of the page starts with a `WHY:` comment that names ADR-ART-A. No code of `cstack/src/` escapes HTML today, and `cstack/package.json` has no runtime dependency.

**Risks.** `cstack/src/manifest.ts` changed in each of its last six commits, and `cstack/src/cli.ts` and `cstack/test/manifest.test.ts` change with it. #256, #257 and #260 run at the same time and may add to these files, so the count of commands in `manifest.test.ts` and in the README can conflict at the update of the branch. The old `cstack/test/manifest.test.ts` and the old `readme-removed-commands.test.ts` will fail on the new code when `cstack publish` runs them, because the count changes. This is information for the pull request. A new test file that imports a module the old code lacks fails to load on the old code, so the push proof may count it as an error and not as a failing case. The changed count of `manifest.test.ts` fails on an assertion, so the push still has a proof. The HTML file is a security surface. A test that looks for attributes whose name starts with `on` must read the attributes of each tag and not search the whole text, because the escaped sketch inside `srcdoc` holds such words as text.

**Governing decisions.** ADR-ART-A records the rules of the HTML file and the rule that it shows only the visuals that `readPage()` returns. This ticket adds a paragraph to it. ADR-ART-B gives the records of the run state that choose the state of the page. ADR-ART-C says that a missed stop comes first on the page, and that the builder opens its stop with `cstack report submit question --topic <topic>`, so a stop of the build has no moment. Section 8 of the specification describes the four states. ADR-SIC-B and ADR-SIC-H govern the run folder and the shape of a command.

## Facts

<!-- Phases questions and plan fill this section. Write one line for each fact that the plan relies on. A fact that comes from the code has this form: "- <the fact> Source: `<path>`, line <n>: "<the quoted text>"". The path is relative to the repository root. The line <n> is one line number, never a range. The quoted text is what that line says, copied as it is. A fact that comes from the user has this form: "- <the fact> Source: the user, on <YYYY-MM-DD>". Write the single word "none" when the plan relies on no fact. Do not write "none" next to a fact. -->

- The page reader skips the lines of comments and of code fences when it looks for visuals. Source: `cstack/src/page/read.ts`, line 133: "if (comments.has(line) || fenced.has(line)) return;"
- The page reader finds a visual anywhere in a line, with a pattern that refuses a space inside the parentheses, so an image with a title is not a visual. Source: `cstack/src/page/read.ts`, line 135: "for (const match of text.matchAll(/!\[([^\]]*)\]\(([^)\s]*)\)/g)) {"
- The page reader keeps only the first line of a visual whose name appears twice. Source: `cstack/src/page/read.ts`, line 145: "if (first === name) continue;"
- A decision of the page is a line that starts with a dash and a space. Source: `cstack/src/page/read.ts`, line 76: "const decision = /^- (\S.*)$/.exec(text.trimEnd());"
- `scan()` opens a code fence on any line that starts with three backticks or tildes, whatever follows them. Source: `cstack/src/markdown-scan.ts`, line 42: "const open = /^ {0,3}(`{3,}|~{3,})/.exec(text);"
- `cstack page save` refuses a page with any problem, so a stored page has none. Source: `cstack/src/commands/page-save.ts`, line 67: "if (problems.length > 0) {"
- `cstack page save` writes `page.md` after the visuals, then removes the old visuals that the new page no longer names. Source: `cstack/src/page/store.ts`, line 55: "rmSync(join(folder, name), { force: true });"
- `writeFileAtomic()` names its temporary file after the process, so two processes never write the same temporary file. Source: `cstack/src/run-state.ts`, line 201: "const temporary = `${path}.${process.pid}.tmp`;"
- `writeFileAtomic()` ends with a rename, so a reader sees the old file or the new file, never half a file. Source: `cstack/src/run-state.ts`, line 203: "renameSync(temporary, path);"
- `readState()` refuses a run state of `cstack-run/1`. Source: `cstack/src/run-state.ts`, line 244: "if (data !== null && typeof data === "object" && (data.format as string) === "cstack-run/1") {"
- A stop that a question opened has no moment. Source: `cstack/src/run-state.ts`, line 39: "moment?: Moment;"
- A stop waits while it has no answer. Source: `cstack/src/run-state.ts`, line 265: "return (state.stops ?? []).filter((stop) => !stop.answer).sort((a, b) => a.number - b.number)[0];"
- `readPublishRecord()` returns nothing when `publish.json` does not exist. Source: `cstack/src/publish/record.ts`, line 17: "if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;"
- The group `page` of the command line knows only `save` today. Source: `cstack/src/cli.ts`, line 60: "page: (args, io) => dispatchSubcommand("page", args, io, { save: (a, i) => pageSave(a, i) }),"
- The manifest test expects fourteen built commands. Source: `cstack/test/manifest.test.ts`, line 113: "expect(COMMANDS.filter((c) => c.built)).toHaveLength(14);"
- The README counts fourteen commands. Source: `README.md`, line 81: "`cstack` has fourteen commands. Run `cstack` with no argument to see how to call each one."
- A test expects the sentence of the README that counts the commands, word for word. Source: `cstack/test/readme-removed-commands.test.ts`, line 14: "expect(readme).toContain("`cstack` has fourteen commands.");"
- `readState()` checks only the format of `state.json` and returns the rest without checking the type of any field. Source: `cstack/src/run-state.ts`, line 256: "return data as RunState;"
- `cstack page save` refuses a visual that is a symbolic link or a folder. Source: `cstack/src/commands/page-save.ts`, line 51: "kind = lstatSync(visualPath).isFile() ? "file" : "irregular";"
- `cstack page save` writes `page.md` after every visual. Source: `cstack/src/page/store.ts`, line 48: "writeThroughTemporary(folder, PAGE_FILE, page);"
- Each file of the stored page is written through a temporary file and a rename. Source: `cstack/src/page/store.ts`, line 27: "renameSync(temporary, join(folder, name));"
- The verdicts of the CTO advisor are go, stop and send-back. Source: `cstack/src/run-state.ts`, line 24: "export const VERDICTS = ["go", "stop", "send-back"] as const;"
- The HTML file shows the delivery for any verdict after the build, whatever its value. Source: `cstack/src/page/html.ts`, line 54: "else if (Array.isArray(record.verdicts) && record.verdicts.some((verdict) => isObject(verdict) && verdict.moment === "after-build")) name = "delivery";"
- In a delivery, the place of the decisions is rebuilt from its decision lines only. Source: `cstack/src/page/html.ts`, line 105: "for (const decision of read.decisions) items.push(inlineToHtml(decision.text));"

## Decisions

- The decisions of this ticket are already made, in the ticket body and its section "CTO review". The HTML file holds everything it shows. Each SVG goes in as a `data:` address inside `<img>`, and each sketch goes in through `srcdoc` in a frame with `sandbox=""`. The Content Security Policy is the first element of `<head>`. The converter escapes every text first and adds tags second, and only `https://` links stay links. The maintainer took these decisions on 2026-12-15, so do not ask about them again. (2026-12-16, from the brief of the run)
- The HTML file shows only the visuals that `readPage()` of `cstack/src/page/read.ts` returns, read from `<run folder>/page/`. Every other image syntax of markdown shows as plain text, such as a reference-style image or an image with a title. The file never opens a path that the page reader did not check. (2026-12-16, from the brief of the run and the first comment on the ticket)
- `scan()` of the page reader treats a line such as three backticks followed by text as the start of a code fence, while CommonMark does not. So the converter can disagree with the page reader about where a code block starts. The rule that only the visuals of `readPage()` show covers this case. (2026-12-16, from the first comment on the ticket)
- The records of the run state come from #254, in `cstack/src/run-state.ts` and `cstack/src/report/records.ts`. The optional fields of `RunState` are `stops`, `verdicts`, `noNewBehaviour`, `branch` and `targetBranch`. A stop holds `number`, `time`, `topic`, `question`, an optional `moment` and an optional `answer` with `time` and `text`. A verdict holds `moment`, `value`, `time` and `text`. `noNewBehaviour` holds `reason` and `time`. The moments are `before-code` and `after-build`. The topics are `architecture`, `shared-structure`, `complexity`, `security`, `blocked` and `advisor-failed`. `waitingStop()` gives the stop that waits. (2026-12-16, from the second comment on the ticket)
- The state has no lock. A command that reads it reads it fresh. This ticket only reads the state and never writes it. (2026-12-16, from the second comment on the ticket)
- The user leads like a CTO, without micromanagement. A ticket that reaches its pull request with no question is the normal case. Ask the user only about an architecture decision, a shared structure, the algorithmic complexity or a strong security decision. The HTML file is a security surface, but the ticket already decides its rules. So ask only when you find something that the ticket did not foresee. (2026-12-16, from the brief of the run)
- Send the question round and the approval gate to the coordinator, as the guides say, and keep each one very short. When the round has no real question, say so in one line. (2026-12-16, from the brief of the run)
- This ticket adds cases that fail on the old code, starting with the paragraph `<script>alert(1)</script>` in `cstack/test/page/markdown.test.ts`. So `## Implementation units` has no `No new behaviour:` line, and `cstack publish` proves the ticket with these cases at the push. (2026-12-16, from the brief of the run)
- `cstack publish` runs the old version of each changed or deleted test file on the new code. A failure there is information for the pull request, and it never blocks the push. The pull request says what `cstack publish` really printed, never a forecast, and explains each kind of failure in one sentence. (2026-12-16, from the brief of the run)
- When `cstack publish` exits with an error, follow the publish guide, and send the problem to the coordinator before you do anything else. Never fix `cstack` in this branch to get past it, and never publish with the build of this branch. (2026-12-16, from the brief of the run)
- Ticket #255 belongs to epic #245, "Agents run the ticket", in milestone A1, "The page and the run state". It is the last ticket of A1. The specification is `docs/projects/agents-run-the-ticket.md`. Read the epic, user stories US-1, US-2 and US-9, section 8 of the specification, and every comment on #255 before you plan. (2026-12-16, from the brief of the run)
- #252, #275, #253 and #254 have merged. #252 added `locateRun()` in `cstack/src/run-locate.ts`, `runName()` in `cstack/src/run-state.ts`, and the option `--run <name>` on every command. #275 split the tests of `cstack publish` into six files named `cstack/test/publish-<topic>.test.ts`. #253 added `cstack page save` and the page reader `readPage()`. #254 added the stops, the verdicts and the answers to the run state, and new kinds of `cstack report submit`. The decision records ADR-ART-A, ADR-ART-B, ADR-ART-C and ADR-ART-D are in `docs/decisions/`. (2026-12-16, from the brief of the run)
- The line numbers of the ticket have moved since it was written. Find each place by its content, never by its line number. (2026-12-16, from the brief of the run)
- Four tickets run at the same time, each in its own worktree: #255, #256, #257 and #260. They share a few files, where each ticket only adds its own part, such as `cstack/src/manifest.ts`, `cstack/src/run-state.ts` and `cstack/test/prompts.test.ts`. Keep the change in these shared files to what this ticket needs, and never reorder or reformat what is already there. This ticket adds one entry to `cstack/src/manifest.ts` and one to the group `page` of `cstack/src/cli.ts`. (2026-12-16, from the brief of the run)
- When another of these tickets merges before this one, `cstack publish` brings this branch up to date with `main`. When the update meets a conflict in a shared file, keep both sides, because each side is the work of one ticket. Then run `npm run typecheck` in `cstack/` and the tests. If a conflict touches more than such additions, stop and tell the coordinator. (2026-12-16, from the brief of the run)
- Change only the files of this ticket. Do not change the version in `cstack/package.json` or `cstack/package-lock.json`, and do not add a runtime dependency. Never change `.cstack/settings.json` in this branch. Commit the paragraph added to ADR-ART-A apart from the code. (2026-12-16, from the brief of the run)
- A commit that changes code, prompts or tests uses its layer label as scope, such as `feat(cli): ...`, and a fix after a review keeps that scope. Commit code and documentation separately. (2026-12-16, from the conventions file `CLAUDE.md`)
- `cstack/test/guides/helpers-are-sub-agents.test.ts` refuses a sentence that tells Claude to start an Orca worker, except in `independent-review.md`. Never add a step that makes a ticket start an Orca worker. The user confirmed this rule on 2026-12-03. (2026-12-16, from the brief of the run)
- Never start an Orca worker for a helper, and never run `orca orchestration worker-start`, `orca worktree create` or `orca worktree rm`. Every helper starts as a Claude Code sub-agent. The only exception is an independent review by an agent other than Claude, and only when the settings ask for it. You may run `orca orchestration check` and the commands that the guides and the preamble of Orca give you to talk to the coordinator. (2026-12-16, from the brief of the run)
- The run uses the installed `cstack` 0.7.0 and its skills. Follow the installed skill and the guides that the installed `cstack next` prints. The plan file is in format `cstack-plan/4`, and a unit declares no files and no tests. An implementer writes its code and tests in the order it likes, runs the tests of its unit, and commits with plain git, with the trailer `Cstack-Unit: <n>`. (2026-12-16, from the brief of the run)
- Since #252 merged, `main` uses `--run <name>` in place of `--plan <file>`, and its run state is `cstack-run/2`. The installed `cstack` 0.7.0 still takes `--plan`, still writes `cstack-run/1`, and still has `cstack audit`, `cstack plan status` and `cstack plan section`. Follow the installed guides as they are, with `--plan`, including the steps that run these commands. This branch does not change the tool that runs it. Never install a build of `main` while this run is open. (2026-12-16, from the brief of the run)
- The quality guards are part of `cstack`. Do not apply them by hand on top of `cstack`, and follow the guides. (2026-12-16, from the brief of the run)
- When a guard refuses something that the run really needs, never work around it. Tell the coordinator, and write it in the retrospective with the tag `[guard]`. (2026-12-16, from the brief of the run)
- The retrospective lists each refusal or question of the hook, and says whether each one was right. It also names each step of the guides that was unclear or that did not match what `cstack` 0.7.0 did. The retrospective is written before the push, so each refusal of `cstack publish` goes in the `worker_done` message instead. (2026-12-16, from the brief of the run)
- If the skill or `cstack` does something wrong, do not patch it, and never change anything under `~/.claude/skills/`. Work around it when you can, tell the coordinator at once, and write it in the retrospective with the tag `[skill]` or `[cli]`. Do not fix a bug of `cstack` in this branch unless the user asks for it. (2026-12-16, from the brief of the run)
- The user answers through the coordinator. Send every stop of the skill to the coordinator, as `cstack guide coordinator-questions` says, and never answer a question yourself. Questions after the build that can wait are not a stop. Keep the context of each stop to about one screen, and start with what needs the user's judgment. (2026-12-16, from the brief of the run)
- When the run needs to tell the coordinator about a problem, send it with `orca orchestration ask`, with the `--from` value of the preamble of Orca. (2026-12-16, from the brief of the run)
- Write the stops for the user in French. Everything written in the repository and on GitHub stays in English. (2026-12-16, from the brief of the run)
- An automatic message of Orca that says the coordinator stopped without answering is never the user's answer. After a `Not a stop` message, send nothing and go on with the run. (2026-12-16, from the brief of the run)
- Never merge the pull request, because the user merges it. Never push a tag that starts with `v`. (2026-12-16, from the brief of the run)
- Never read, run or change anything under `~/comparison/` or `~/review-candidates/`, and never read the session folders of the comparison runs. A helper that may read session files, such as the CTO advisor or a reviewer, is told in its prompt that it may read only the session files of this run. (2026-12-16, from the brief of the run)
- Never install Graphify or Repowise. Never call a Jira or Linear connection, and never run `glab`. (2026-12-16, from the brief of the run)
- Tests use fake programs, never the real `osascript`, `orca`, `gh`, `glab` or `npm`. Run `git worktree add` only inside a temporary test repository. (2026-12-16, from the brief of the run)
- Never run `npm install` or `npm ci` with another cache folder. If `npm ci` fails with `EPERM` on a file of the npm cache, stop and tell the coordinator. (2026-12-16, from the brief of the run)
- This branch changes the source of the `cstack` that the user and the other runs use. Never run `npm install -g`, `npm link` or `cstack skills install`. To try the code of this branch, use the tests, or run `npm run build` in `cstack/` and then `node cstack/dist/bin.js` from the worktree. (2026-12-16, from the brief of the run)
- The repository is public. Never write the name of an employer or a client, a work ticket key, a count from work retrospectives, or a path from this machine. This covers files, commits, the pull request, ticket comments, the plan file and the retrospective. Test data and examples use the sample names `user`, `someone` or `runner`. (2026-12-16, from the brief of the run)
- Before `cstack publish`, run two checks and go on only if both pass. First, `git log --format='%ae %ce' origin/main..HEAD` shows only the address that ends in `@users.noreply.github.com`. Second, write `git log -p origin/main..HEAD` and the drafted pull request title and body into a temporary file outside the repository, and `python3 -B scripts/private_names.py check <that file>` exits with 0. Never print the private list. (2026-12-16, from the brief of the run)
- Never edit anything under the top-level `skills/` folder, which is frozen. (2026-12-16, from the brief of the run)
- If the `cstack` check of continuous integration is cancelled with "The job was not acquired by Runner", or never gets a macOS machine, it is not a code failure. Rerun it with `gh run rerun <run id>`. After two reruns that get no machine, stop waiting and tell the coordinator with `orca orchestration ask`. (2026-12-16, from the brief of the run)
- Keep the author dates of the commits. Never use `--reset-author`, `--ignore-date` or `--committer-date-is-author-date`. (2026-12-16, from the brief of the run)
- Never use `git commit -a` for a fix. Run one action per shell call when an action changes files or commits. (2026-12-16, from the brief of the run)
- Only one agent changes a file at a time, and no agent writes a temporary copy inside the worktree. (2026-12-16, from the brief of the run)
- `cstack tracker comment` once printed a 504 error from GitHub, yet the comment was posted. Before you post a comment again after an error, read the ticket to see whether it is already there. (2026-12-16, from the brief of the run)
- In the run of #248, `cstack tracker move` exited with 1 although it printed "Moved" and the label was set. If it happens again, check the label on GitHub and go on. Keep the full standard error output, and copy it into the retrospective with the tag `[cli]`. (2026-12-16, from the brief of the run)
- Write the path of the plan file itself in every `cstack` command, never a shell variable such as `$P`. (2026-12-16, from the brief of the run)
- Never delete a folder with a path that a command substitution builds, such as `rm -rf "$(cat file)"`. Write the literal path instead. (2026-12-16, from the brief of the run)
- Never name the folder of the run records, `<git dir>/cstack`, in a shell command, not even to read it or to wait on it. The hook refuses such a command. Use the `cstack` commands that the guides give. (2026-12-16, from the brief of the run)
- Write test code that quotes a path inside the `.git` folder of a temporary test repository with the Edit or Write tool, never with a shell heredoc. The hook takes such a path for the run records and refuses the call. (2026-12-16, from the brief of the run)
- Never use `git stash` to see a test fail on the old code, because the hook refuses it and the stash is shared by every worktree. Run the new test before you change the code instead. (2026-12-16, from the brief of the run)
- If the run stops on a usage limit, resume the same executor, with its context, when you can. Never start a second executor on the same branch. When the executor hands back an interim report while a helper still runs, wait for that helper, then resume the same executor with its result. (2026-12-16, from the brief of the run)
- Before a helper reports, it waits until each background task that it started has finished, such as a test run. The same holds for the executor before its report. The prompt of each helper that runs tests says this. (2026-12-16, from the brief of the run)
- Before you apply a fix that a reviewer asks for, check it against `## Decisions` and `## Facts`. A fix that goes against a line there becomes a question for the user, as the review guide says. (2026-12-16, from the brief of the run)
- After you resolve a conflict during the update of the branch, run `npm run typecheck` in `cstack/` before the tests. (2026-12-16, from the brief of the run)
- A unit that changes an option also changes every mention of it in the guides, the prompts and the README, in the same commit. `cstack/test/manifest.test.ts` refuses a mention whose option the command does not have, so the suite fails between two commits that split them. (2026-12-16, from the brief of the run)
- Four tickets run on this machine at the same time, so the machine is busy. If a case passes its five-second timeout of vitest during a full run, run its file alone before you look for a bug. Never count such a timeout as a failure of the code before that. The full `npm test` takes about 90 seconds, so give it a shell timeout above two minutes. (2026-12-16, from the brief of the run and the conventions file `CLAUDE.md`)
- In the run of #252, GitHub refused the pull request that `cstack publish` tried to open, because its body was over 65,536 characters. This is a known bug of `cstack`. If `cstack publish` fails this way, stop and tell the coordinator. Never shorten the section of the checks by hand. (2026-12-16, from the brief of the run)
- In the run of #243, `cstack publish` listed test cases whose titles a loop builds as new cases that prove nothing. This is a known bug of `cstack`. If it happens, mention it in the pull request and go on. (2026-12-16, from the brief of the run)
- Before the plan fixes a new sentence of a guide, a prompt or a plan, write it into a draft file outside the worktree. Then run `node cstack/scripts/check-wording.ts <draft file> <place>` from the repository root. Also run `skill-size.test.ts` and `e2e/chain.ts` on the new sentence, because the script does not cover them. (2026-12-16, from the conventions file `CLAUDE.md`)
- A command prints through the `io` argument of `run` and returns its exit code. No code calls `process.exit()`. A command checks its arguments before it reads git or starts another tool, and it prints its usage line exactly as `cstack/src/manifest.ts` writes it. (2026-12-16, from the conventions file `CLAUDE.md`)
- The converter finds the code fences and the comment lines with `scan()` of `cstack/src/markdown-scan.ts`, so it agrees with the page reader on every line. A fenced block shows as a `pre` block with escaped text. Its info string, such as `ts`, is dropped and never becomes an attribute. (2026-12-16, an assumption not asked, from the first comment on the ticket)
- A line inside an HTML comment of the page shows as escaped plain text, like any other raw HTML. (2026-12-16, an assumption not asked, from scope point 1)
- Ordered list items may start with any number followed by a dot and a space, such as `2. `. A list line that is indented shows as an item of the same flat list. (2026-12-16, an assumption not asked, from scope point 1)
- A visual shows only on the line where `readPage()` found it, with the name that `readPage()` returned for that line. The converter matches the pair of line and name, never the name alone. So a name that the page names twice shows once, and a visual never shows inside the question of a stop. Any other image shows as plain text. (2026-12-16, the user, through the coordinator)
- The command reads each visual from `<run folder>/page/<name>`, and only when `lstatSync()` says it is a regular file, so a symbolic link is never followed. When the file is missing or is not a regular file, the place of the visual shows one escaped sentence that names it as missing, and the command goes on. The SVG goes into its `data:` address in base64. (2026-12-16, an assumption not asked, from scope point 4 and the advice before the plan)
- The converter reads each line in one pass, with no pattern that can backtrack for a long time, so its time grows in proportion to the length of the page. A test gives the converter alone a line of 100,000 marks and expects an answer in under one second. (2026-12-16, the user, through the coordinator)
- Every value that the file takes from `state.json` or `publish.json` is escaped, the topic of a stop included. A value that is not a string shows as its JSON text, so a damaged state never crashes the command. (2026-12-16, the user, through the coordinator)
- The browser check of the build uses a sample file outside the run folder, with an SVG and a hostile sketch that tries every common way to reach the network. It checks that both visuals show, that the console reports no blocked part of the file itself, and, with the developer tools, that no request left the page. (2026-12-16, the user, through the coordinator)
- The state of the page is chosen in this order. A waiting stop with the topic `blocked` gives the blocked ticket. Otherwise, a waiting stop with the moment `after-build` gives the delivery with a missed stop. Otherwise, any waiting stop gives the stop for a decision. With no waiting stop, a verdict with the moment `after-build` gives the delivery. Otherwise, the file has no banner. A waiting stop is a stop with no answer. (2026-12-16, an assumption not asked, from scope point 6)
- The banner lists every waiting stop in the order of its number, each with its topic and its question. The question is outside input, so it goes through the same converter as the page, with no visual and no fact. (2026-12-16, an assumption not asked, from scope point 7)
- In the two states of a delivery, the file builds the place "Decisions taken alone" right after the banner, and leaves out the lines of that place where the page has them. The line "no new behaviour" comes first, as "No new behaviour: <reason>". The decisions of `readPage()` follow, in their order. When there is no decision and no such line, the place holds the one sentence "The agents took no decision alone.". In the other states, that place stays where the page has it. (2026-12-16, an assumption not asked, from scope point 7)
- Each fact of the place "Sourced facts" shows its text, then its source in small grey text under it. The source is written back from its parsed form: `` `<path>`, line <n>: "<quote>" ``, `the ticket <key>` or `the user, on <date>`. (2026-12-16, an assumption not asked, from scope point 5)
- The link to the pull request comes at the end of the file whenever `publish.json` holds one, in every state. It is a link only when it starts with `https://`, and plain text otherwise. A `publish.json` that cannot be read or is not JSON gives exit code 3. (2026-12-16, an assumption not asked, from scope point 7)
- The Content Security Policy is `default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'`. A frame that `srcdoc` fills inherits it, so a sketch can use its own inline style and `data:` images, and nothing else. (2026-12-16, an assumption not asked, from scope point 5)
- `cstack page html` prints only the absolute path of `page.html`, on one line, so that a script can open it. It writes the file with `writeFileAtomic()` of `cstack/src/run-state.ts`. (2026-12-16, an assumption not asked, from scope point 8)
- With no stored page, `cstack page html` prints "cstack page html: no page is stored for the run <run> yet. Store one with cstack page save <file>." on standard error and exits with 1. (2026-12-16, an assumption not asked, from scope point 8)
- The entry of the manifest has the usage line `cstack page html [--run <name>]` and the ticket 255. The command prints the usage line as `Usage: cstack page html [--run <name>]`. The entry comes right after the entry of `cstack page save`. (2026-12-16, an assumption not asked, from scope point 8)
- `README.md` describes `cstack page html` right after `cstack page save`, and it counts fifteen commands. `cstack/test/readme-removed-commands.test.ts` expects the new count. Both change in one `docs` commit, as #253 did. (2026-12-16, an assumption not asked, from the code mapping)
- The banners use these sentences. The blocked ticket: "The ticket is blocked.". The delivery with a missed stop: "The build is done, and a decision waits for your answer before the push.". The stop for a decision: "A decision waits for your answer.". The delivery: "The ticket is delivered.". Each waiting stop starts with "Stop <n>, on the topic <topic>:". (2026-12-16, an assumption not asked, from scope point 7)
- The user approved the plan as written, with its five units. (2026-12-16, the user, through the coordinator)
- When the run ends, whatever the ending, report with one `worker_done` to the coordinator. Say the outcome in one sentence, give the path of the retrospective file, and say what the user still has to do. Stay available after it, because the coordinator may ask to update the branch after another pull request merges. (2026-12-16, from the brief of the run)

## Architecture

The ticket and its CTO review lock the approach, so no architecture choice remains. Three new modules split the work. `cstack/src/page/markdown.ts` holds `escapeHtml()` and the converter, which turns the lines of a markdown text into HTML and knows nothing about runs. `cstack/src/page/html.ts` chooses the state of the page from the run state and builds the whole document: the policy, the style, the banner, the moved decisions, the page and the link of the pull request. It reads no file, so its tests pass plain values. `cstack/src/commands/page-html.ts` finds the run, reads `page.md`, the visuals and `publish.json`, calls `html.ts`, and writes `page.html`. No new decision since the question round.

Security by design: the change has no endpoint, no database and no secret. Its outside input is the text of the page, the visuals, and the strings of `state.json` and `publish.json`. Unit 1 escapes every text before it adds a tag, and Unit 2 escapes every value of the run state. Each unit tests the negative criteria of the code it writes, so no separate unit is needed.

## Implementation units

<!-- Phase plan writes the units here. Until then this section holds no unit. Every unit has the heading "### Unit <n>: <name>", numbered 1, 2, 3 with no gap. The heading carries no status, because the status comes from git. The lines of a unit come in this order:
- Minimum code: what the unit builds, and what its tests check
- Refactor:
- Commit message: on one line only
- Depends on: unit numbers separated by ", ", or the word none
- Design specification: optional, for user-interface units only
- Blocked: <reason>, optional, written by the executor
- Worktree: <path, with ~/ in place of the home folder>, optional, written by older versions of cstack when a unit ran in a child worktree, never by a person
Free notes come after these lines.
A unit declares no files and no tests. Its implementer writes the code and the tests in the order it wants, and it may change files that the unit does not name.
Each unit commit carries the trailer "Cstack-Unit: <n>" in the final paragraph of its message, together with any other trailer such as Co-Authored-By. git does not read a trailer outside the final paragraph. A commit with two Cstack-Unit lines counts for both units. -->

### Unit 1: Write the markdown converter that escapes every text first

- Minimum code: Write `cstack/src/page/markdown.ts`, which starts with a `WHY:` comment that names ADR-ART-A. It exports `escapeHtml(text)`, `inlineToHtml(text)` and `markdownToHtml(text, options)`, as the notes below describe. Write `cstack/test/page/markdown.test.ts` with the cases below, and write the first one first: the paragraph `<script>alert(1)</script>` comes out as `<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>`. See it fail before you write the converter.
- Refactor: none
- Commit message: feat(cli): add the markdown converter of the page, which escapes every text before it adds a tag
- Depends on: none

**`escapeHtml(text)`.** It is the one function that escapes. It replaces `&` with `&amp;`, `<` with `&lt;`, `>` with `&gt;`, `"` with `&quot;` and `'` with `&#39;`, in one pass. Every text and every attribute value of the file goes through it, the sketch inside `srcdoc` included.

**`inlineToHtml(text)`.** It escapes the whole text first, then reads the escaped text once from left to right and adds tags only for these marks. A code span is a run of backticks closed by a run of the same length, and it becomes `<code>` with no other mark inside. `**text**` becomes `<strong>`. `*text*` and `_text_` become `<em>`. `[text](address)` becomes `<a href="address">text</a>` only when the address starts with `https://` and holds no space. Its text shows as escaped text, without other marks. Any other link, such as `javascript:`, `file:` or `http:`, stays plain text with no `href`. A mark that is never closed stays plain text. Use a stack of open marks and indexes found ahead in one pass, never a lazy pattern such as `\*\*(.+?)\*\*`, so that the time grows in proportion to the length of the text.

**`markdownToHtml(text, options)`.** It splits the text into lines as `readPage()` does, and it calls `scan()` of `cstack/src/markdown-scan.ts` for the headings, the fenced lines and the comment lines. Line numbers start at 1, as in `readPage()`. The blocks are these:

- A heading that `scan()` found becomes `<h1>` to `<h6>`, with its text through `inlineToHtml()`.
- A fenced block, from its opening line to its closing line, becomes `<pre><code>` with the escaped lines inside, and without the two fence lines. Its info string is dropped and never becomes an attribute. A fence that is never closed runs to the end of the text.
- Consecutive comment lines become one `<p>` of escaped text, with no mark read, and with `<br>` between the lines.
- A line that starts with optional spaces, then `- `, `* ` or a number followed by `. `, is a list item. Consecutive items of the same kind form one `<ul>` or `<ol>`, and the lists are flat. The text of an item goes through `inlineToHtml()`.
- A blank line ends a paragraph or a list.
- Any other line belongs to a paragraph. Consecutive lines of a paragraph go through `inlineToHtml()` one by one and are joined with `<br>`. So a table, a quote and raw HTML show as escaped text.

**The options of `markdownToHtml()`.** All three are optional.

- `visuals`: a map from the key `<line>:<name>` to the content of a visual, for the visuals that `readPage()` returned. A content is `{ kind: "svg", bytes }`, `{ kind: "sketch", text }` or `{ kind: "missing" }`. On a line outside a code span, the text `![<title>](<name>)` becomes a visual only when the map holds the key of that line and that name, and only the first time on that line. Everything else shows as text, such as a second occurrence, an image with a title like `![t](a.svg "x")`, or a reference-style image like `![t][r]`. An SVG becomes `<img alt="<title>" src="data:image/svg+xml;base64,<the bytes in base64>">`. A sketch becomes `<iframe sandbox="" title="<title>" srcdoc="<the sketch through escapeHtml()>"></iframe>`. A missing visual becomes the escaped sentence "The visual <name> is missing from the page folder of the run.".
- `listItem`: a function that takes the line of a list item and may return the inner HTML of its `<li>`. When it returns nothing, the item is converted as usual. `html.ts` uses it for the facts.
- `omit`: a set of lines that the converter leaves out, as if they were blank. `html.ts` uses it to move the place of the decisions.

**The cases of `cstack/test/page/markdown.test.ts`.** The paragraph `<script>alert(1)</script>` comes out as `&lt;script&gt;alert(1)&lt;/script&gt;`. `escapeHtml()` escapes each of the five characters. Each mark of the subset gives its tag: the six levels of heading, a paragraph, a list with `- `, with `* ` and with `1. ` and `2. `, bold, italic with `*` and with `_`, inline code, a code block fenced with backticks and one fenced with tildes, and an `https://` link. A code block keeps its text escaped, and its info string gives no attribute. A table, a quote, a raw HTML line and an HTML comment come out as escaped text. A link to `javascript:alert(1)`, to a `file:` address and to an `http:` address comes out as text with no `href`. An SVG and a sketch on their line give their tags. The same name on a line that the map does not hold, a second occurrence on the same line, an image with a title and a reference-style image come out as text. A missing visual gives its sentence. A line of three backticks followed by more text opens a code block, as `scan()` says. `listItem` and `omit` do their job. The time test gives `inlineToHtml()` a line of 100,000 marks for each of `*`, `**`, `_`, `` ` ``, `[`, `![` and `](`, and a line that alternates them, and expects each answer in under one second. For the negative criteria, a text that holds `<script>alert(1)</script>`, `<SCRIPT>`, `<img src=x onerror=alert(1)>` and `<iframe src="https://example.com">` in a heading, a paragraph, a list item, a code block, a link text and the title of a visual gives no `<script` in any letter case. In that output, no tag has an attribute whose name starts with `on`. Read the tags and their attributes to check this, and never search the whole text, because escaped words such as `onerror` stay in the text. Before the commit, run this file, then `npm run typecheck` in `cstack/`, and wait for each run to end.

### Unit 2: Lay out the page and the state of the run as one HTML document

- Minimum code: Write `cstack/src/page/html.ts`, which starts with a `WHY:` comment that names ADR-ART-A. It exports `choosePageState(state)` and `buildPageHtml(input)`, as the notes below describe. It reads no file. Write `cstack/test/page/html.test.ts` with the cases below.
- Refactor: none
- Commit message: feat(cli): lay out the page, its visuals and the state of the run as one HTML document
- Depends on: 1

**`choosePageState(state)`.** It returns the state of the page and the waiting stops. A waiting stop is a stop with no answer, and the waiting stops keep the order of their number. The state follows the order of `## Decisions`: `blocked`, then `missed stop`, then `decision`, then `delivery`, then `none`. It must not crash on a damaged state, such as `stops` that is not a list or a stop that is not an object.

**`buildPageHtml(input)`.** The input holds `run`, the text of the page, the run state, a map from each visual name to its content, and the value of `pullRequest` from `publish.json`, which may be missing or of any type. The function runs `readPage()` on the text. It builds the `visuals` option of the converter from the line and the name of each visual that `readPage()` returned. It turns every value that it takes from the run state or from `publish.json` into text first: a string stays as it is, and any other value becomes its JSON text. Then it escapes that text. The document has this shape:

- `<!DOCTYPE html>`, then `<html>`, then `<head>`. The first element of `<head>` is `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">`. Then come `<meta charset="utf-8">`, the title "Page of the run <run>", and one `<style>` element. The style holds no `url(`. It gives `.source` a grey color and a smaller font size, and it lets the frame of a sketch take the full width.
- When the state is not `none`, a banner opens the body. It holds the sentence of the state, from `## Decisions`. For each waiting stop, it then holds "Stop <n>, on the topic <topic>:", followed by the question through `markdownToHtml()` with no option.
- In the states `delivery` and `missed stop`, the place "Decisions taken alone" comes right after the banner, as a level-2 heading and a list. The line "no new behaviour" of the run state comes first, as "No new behaviour: " followed by the reason through `inlineToHtml()`. The decisions of `readPage()` follow, each through `inlineToHtml()`. With neither, the place holds the one sentence "The agents took no decision alone.". The lines of that place in the page go into the `omit` option. They run from the first level-2 heading "Decisions taken alone" that `scan()` found to the line before the next heading of level 1 or 2, as `readPage()` reads them.
- The page itself follows, through `markdownToHtml()`. Its `listItem` option gives each fact of `readPage()` its text through `inlineToHtml()`, then `<div class="source">Source: ...</div>` under it. A file source shows as `<code><path></code>, line <n>: "<quote>"`. A ticket source shows as `the ticket <key>`, and a user source as `the user, on <date>`. Every part is escaped.
- When `pullRequest` holds a value, the file ends with "Pull request: " and the link. It is an `<a href>` only when the text starts with `https://`, and plain text otherwise.

**The cases of `cstack/test/page/html.test.ts`.** Each of the four states gives its banner with its sentence and the topic and question of each waiting stop. A run with no waiting stop and no verdict after the build gives no banner. A blocked stop wins over another waiting stop, and a stop with the moment `after-build` wins over a question. In a delivery, the decisions taken alone come right after the banner, with the line "no new behaviour" first among them, and the lines of that place do not appear a second time. A delivery with no decision and no such line says "The agents took no decision alone.". In the stop for a decision, the place stays where the page has it. The source of a fact sits under it in a `div` of the class `source`, and the style makes that class grey and small. An SVG comes out as an `<img>` with a `data:image/svg+xml` address. A sketch comes out as an `<iframe>` with `sandbox=""` and `srcdoc`. The Content Security Policy is the first element of `<head>`. The link of the pull request comes at the end, and an address that does not start with `https://` shows as text. A topic that is a number, a question that is an object and `stops` that is not a list do not crash, and the first two show as JSON text. For the negative criteria, a page whose fact, heading, decision, pull request text and sketch each hold `<script>alert(1)</script>`, with a stop question, a topic, the reason of the line "no new behaviour" and a pull request link that hold it too, gives a file with no `<script` in any letter case, and each tag shows as plain text. Read every tag of that file with its attributes. No attribute name starts with `on`. No `<iframe>` has a `src` attribute or an `allow-` word. Every `src` value starts with `data:`, and every `href` value starts with `https://`. Before the commit, run this file and `cstack/test/page/markdown.test.ts`, then `npm run typecheck` in `cstack/`, and wait for each run to end.

### Unit 3: Add the command cstack page html

- Minimum code: Write `cstack/src/commands/page-html.ts`, which starts with a `WHY:` comment that names ADR-ART-A, as the notes below describe. Add its entry to `cstack/src/manifest.ts` right after the entry of `cstack page save`. Add `html: (a, i) => pageHtml(a, i)` to the group `page` in `cstack/src/cli.ts`, after `save`, and import `pageHtml`. Change the case "holds fourteen built commands and none that is not built" of `cstack/test/manifest.test.ts` to "holds fifteen built commands and none that is not built", with the count 15. Write `cstack/test/page-html.test.ts` with the cases below. Then do the browser check below, before the commit.
- Refactor: none
- Commit message: feat(cli): add cstack page html, which writes the HTML file of the page and prints its path
- Depends on: 2

**The command.** It parses its options with `parseArgs`, `strict: true` and no positional argument, and it takes only `--run`. A wrong command line prints "cstack page html: <the problem>" and "Usage: cstack page html [--run <name>]" on standard error and returns 2, before git runs. Then it calls `locateRun(cwd, run)`, and it ends a `RunLocationError` or a `RunStateError` with `failWith()`. It checks with `lstatSync()` that `<run folder>/page` is a folder and that `page.md` inside it is a regular file. When one of them is missing or is something else, it prints the refusal of `## Decisions` and returns 1. It reads `page.md` and runs `readPage()`. For each visual that `readPage()` returned, it reads `<run folder>/page/<name>` only when `lstatSync()` says it is a regular file. An `.svg` gives its bytes, an `.html` gives its text in UTF-8, and anything else gives a missing visual. It reads `publish.json` with `readPublishRecord()` of `cstack/src/publish/record.ts`. It calls `buildPageHtml()`, writes the result to `<run folder>/page.html` with `writeFileAtomic()`, and prints the absolute path of that file followed by a newline on standard output. It returns 0.

**The entry of the manifest.** Use `runCommand()` with the usage line `cstack page html [--run <name>]` and the summary "Lay out the stored page of the run, its visuals and the state of the run as one HTML file, and print its path.". The exit codes are 0 with `OK`, 1 with "Refused: no page is stored for the run yet. The message names cstack page save.", 2 with `USAGE`, and 3 with `INVALID`. The file is `page-html.ts`, the ticket is 255, and `built` is true.

**The cases of `cstack/test/page-html.test.ts`.** Build the run as `cstack/test/page-save.test.ts` does, and store the page with `pageSave()`. Write any state or `publish.json` with the Edit or Write tool in the test code, never with a shell heredoc. The command prints the absolute path of `page.html` in the run folder, and that file exists and starts with `<!DOCTYPE html>`. A second run replaces the file. With no stored page, it exits with 1, names `cstack page save`, and writes no `page.html`. An unknown option and a positional argument give exit code 2 with the usage line, from a folder that is not a git repository. The same holds through `run()` of `cstack/src/cli.ts` with `page html --nope`. A run state of `cstack-run/1` gives exit code 3, and no `page.html` appears. A run that does not exist gives exit code 3. A `publish.json` that is not JSON gives exit code 3. A stored visual that is replaced by a symbolic link to a file outside the run shows as missing, and the text of the target never reaches the file. A stored page with an SVG, a sketch, a waiting stop and a `publish.json` gives a file with the `<img>`, the `<iframe>`, the banner and the link. Before the commit, run this file, `cstack/test/manifest.test.ts`, `cstack/test/cli.test.ts`, `cstack/test/manifest-implemented.test.ts` and `cstack/test/page-save.test.ts`. Then run `npm run typecheck` and the whole suite in `cstack/`, with a shell timeout above two minutes, and wait for every run to end.

**The browser check.** Run `npm run build` in `cstack/`. Then write a small script and its output in a new folder inside the temporary folder of the system, never inside the worktree and never in a run folder. The script imports `buildPageHtml()` from `cstack/dist/page/html.js` and writes `sample.html`, with a waiting stop, a fact, an SVG chart and a hostile sketch. The sketch has its own inline style. It also tries to reach the network in every common way: an image, a stylesheet, an `@import`, a font, a background image, a prefetch, a preload, a nested frame, an object, an embed, a video poster, an audio file, an outside script, an inline script, an `onerror` handler and a `<meta http-equiv="refresh">`. Point every outside address at `http://127.0.0.1:<a free port>/`, where a small server that you start logs every request. Open `sample.html` through its `file://` address with the browser tools of the harness, such as the Chrome DevTools tools. Check that the SVG and the sketch both show, and take a screenshot. Check that the console reports no blocked part of the file itself, outside the frame of the sketch. List the network requests with the developer tools, and check that the server logged none. Stop the server, and remove the folder. Write what you saw in your report. When the harness has no browser tool, say so in your report, and the check moves to the executor.

### Unit 4: Describe cstack page html in the README

- Minimum code: In `README.md`, replace "`cstack` has fourteen commands. Run `cstack` with no argument to see how to call each one." with "`cstack` has fifteen commands. Run `cstack` with no argument to see how to call each one.". Add the item below right after the item of `cstack page save`, word for word. In `cstack/test/readme-removed-commands.test.ts`, change the case "counts fourteen commands" to "counts fifteen commands", and make it expect "`cstack` has fifteen commands.". Before the commit, run `cstack/test/readme-removed-commands.test.ts` and `cstack/test/fixtures-public.test.ts`.
- Refactor: none
- Commit message: docs(tests): describe cstack page html in the README and count fifteen commands
- Depends on: 3

The new item of `README.md`, on one line: "- `cstack page html` lays out the stored page of the run as one HTML file, and prints the path of that file. The file shows the visuals of the page and the state of the run, such as a question that waits for your answer, or the decisions that the agents took alone. It escapes every text, runs no script and needs no network. Open it in your browser. The command exits with 1 when the run has no stored page yet, so store one first with `cstack page save <file>`. The command finds its run with `--run <name>`, or it takes the current run of the worktree."

### Unit 5: Record the HTML file in ADR-ART-A

- Minimum code: In `docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md`, add a subsection `### The HTML file` right after the subsection `### The visuals`, with the paragraph below, word for word. Change nothing else in the record. Before the commit, run `cstack/test/fixtures-public.test.ts`.
- Refactor: none
- Commit message: docs: record the HTML file of the page in ADR-ART-A
- Depends on: 4

The paragraph of `### The HTML file`: "The command `cstack page html` builds the HTML file in `<run folder>/page.html`. The CTO review of #255 set its rules on 2026-12-15. The file holds everything it shows. Each SVG goes in as a `data:` address inside `<img>`. Each sketch goes in through the `srcdoc` attribute of a frame with `sandbox=""`, so it cannot run a script. A frame that loaded a separate file with `src` would not inherit the Content Security Policy of the page, and a sketch could then load fonts or images from the network. The policy is a `<meta>` tag, and it is the first element of `<head>`, because a browser applies such a policy only to the parts of the page that come after it. It forbids every script and every network access, and it allows only the style inside the file and the images of `data:` addresses. The converter escapes first and adds tags second. One function escapes every text and every attribute value, the sketch inside `srcdoc` included. The converter never copies a tag or an attribute from the page, and only `https://` links stay links. The file shows a visual only on the line where the page reader found it."

## Documentation duties

- The README: applies, written to `README.md`, where a new item describes `cstack page html` and the count of commands becomes fifteen.
- ADR-ART-A: applies, written to `docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md`, where a new subsection records the rules of the HTML file. The new modules name it in their `WHY:` comment.
- The comment on the ticket and on the ticket that builds on it: applies, written to GitHub issues #255 and #262. The comment on #262 gives the usage line of `cstack page html`, what it prints and its exit codes.
- The specification page: does not apply, because no user story changes.
- Release notes: does not apply, because no version is released before A3.

## Blocking questions

<!-- Write the single word "none" when the run has no blocking question. Otherwise write every blocking question of the run, from the question round and from after the build, each with this shape:
### Question <n>: <a few words>
<the question, word for word>
- For: <who can answer it>
- Answer: <the answer, its source and its date in the form YYYY-MM-DD>
Write "- Answer: open" until someone answers. Number the questions from 1 with no gap. -->

### Question 1: page html while a save runs
What happens when `cstack page html` runs while `cstack page save`, or a second `cstack page html`, works on the same run? Should `cstack page html` take the lock of `cstack page save`?
- For: the run, by reading the code, then the user, who can challenge the evidence
- Answer: I checked it in the code, on 2026-12-16. No lock is needed. `cstack page save` writes each file through a temporary file and a rename, so `cstack page html` reads an old or a new file, never half a file. At worst it reads the old page with a visual that the save has just removed, and then it shows that visual as missing for this one file. Two runs of `cstack page html` write through temporary files named after their process and a rename, so the last one wins with a whole file. The user confirmed this answer, through the coordinator, on 2026-12-16.

## Changes to what the ticket fixes

<!-- Phase questions and phase plan fill this section. Write one line for each change to what the ticket fixes, such as a function signature or a message: "- <the change> Blocking question: <n>". The number <n> is the blocking question where the user decided the change. Write the single word "none" when nothing changes. Do not write "none" next to a change. -->

none

## Review log

Impact notes: all the code is new, so no outside caller of the new modules exists. The edits to existing files are one entry in `cstack/src/manifest.ts`, one in `cstack/src/cli.ts`, the count in `cstack/test/manifest.test.ts`, the README with its test, and a paragraph in ADR-ART-A. Those files are checked by their own tests, which pass.

Four reviewers ran.

- Correctness and security, both found: `close()` in `cstack/src/page/markdown.ts` copied the stack of open marks for each closing mark, so some lines took seconds. Fixed by using `lastOpen()`, with three new timing cases. Fixed: negative criterion 7 had no test, so `cstack/test/no-runtime-dependency.test.ts` now checks it. Fixed: a visual on a heading line showed as text, so headings now go through the line converter.
- Declined, with the reason: a visual inside a fact or inside the moved place "Decisions taken alone" still shows as text or disappears. This fits `## Decisions`, which says the converter shows a visual only where the page reader found it, and it is not a safety risk. The image pattern of the page reader is slow on 50,000 `![`, and the converter copies it. A fix belongs to the page reader, outside this ticket, so it goes in the pull request as one sentence.
- Conventions: no finding above the threshold. The copied image pattern and the literal `page.html` name were noted and left as they are.
- Simplicity: removed the unused second argument of `listItem` and the `export` of `BANNERS` and `PageStateName`. Declined: the pointer tables of `inlineToHtml`, because `## Decisions` asks for linear time. Declined: the `pre` helper, which saves two lines only.

Independent review: no fix, three judgment calls for the pull request. The reviewer ran the browser check with headless Chrome from the shell, because the Chrome tools of the harness failed: the SVG and the hostile sketch both showed, no script ran, the console blocked parts only inside the sketch, and the network log shows no outside request.
1. A nested frame with an `https://` address inside a sketch still makes Chrome look up the host, although the policy blocks the frame and no request is sent. So the file blocks network requests, but not host lookups.
2. Any verdict after the build gives the banner "The ticket is delivered.", a send-back verdict included. The ticket asks for this, but the banner may mislead after a send-back.
3. In a delivery, the page still shows its own "Pull request" section, and the link of `publish.json` then appears a second time, at the end of the file.

## Briefing

### What you should know about what was built

The command `cstack page html` now exists. It turns the stored page of a run, its visuals and the run state into one HTML file, and prints its path. It does what the ticket asks: each of the seven negative criteria has a test, and the 66 cases of the six test files of this ticket pass when I run them again. The independent reviewer opened a hostile sample in Chrome: the SVG and the sketch show, no script runs, and no request leaves the page.

Nothing needs an action from you before the merge.

**What to watch.**

- After the build, a `send-back` verdict still gives the banner "The ticket is delivered.". This is the rule of the ticket, but it will mislead after a send-back. The ticket that moves runs to four phases (#262) is the right place to fix it.
- A sketch that holds a frame with an `https://` address makes Chrome look up the host name, even though no request leaves. So an outside DNS server could learn that the file was opened. The risk is low, because the agents write the sketches, and nobody tested Safari at all.
- The existing page reader is slow on a hostile line, about 1.4 seconds for 80,000 characters of `![`, and the converter copies its image pattern. The command is never slower than the `cstack page save` that comes before it.

**What changed since the plan.**

- A visual on a heading line now shows, while the plan sent headings through the text converter only.
- A test now checks that `cstack/package.json` gains no runtime package, which the plan did not foresee.
- The independent reviewer did the browser check with headless Chrome from the shell, because the Chrome tools of Claude Code failed.
- In a delivery, the place "Decisions taken alone" is rebuilt from its decision lines only, so a visual or a paragraph placed there disappears. The plan wanted this, and a reviewer pointed it out.

#### Details

The build matches the plan and the ticket. I ran `cstack/test/page/markdown.test.ts`, `cstack/test/page/html.test.ts`, `cstack/test/page-html.test.ts`, `cstack/test/manifest.test.ts`, `cstack/test/readme-removed-commands.test.ts` and `cstack/test/no-runtime-dependency.test.ts` on commit `27a0f1c8`, and the 66 cases passed. `origin/main` has not moved since the branch started, so no update of the branch is pending. The tickets that run at the same time (#256, #257, #260) do not add a command, as far as their bodies say, so the count of fifteen commands in `cstack/test/manifest.test.ts`, `README.md` and `cstack/test/readme-removed-commands.test.ts` should not conflict.

The questions before the plan are all resolved. The lock question stayed answered with no lock: `cstack/src/commands/page-html.ts` reads each file once and writes `page.html` with `writeFileAtomic()` (line 65), and a visual that disappears during the read shows as missing (lines 52-59). The visuals match on the pair of line and name, through the key `${visual.line}:${visual.name}` (`cstack/src/page/html.ts`, line 81). The inline converter is linear: the review found a copy of the stack of open marks in `close()`, which made some lines take seconds, and the fix with `lastOpen()` came with three timing cases (`cstack/test/page/markdown.test.ts`, from line 57). Every value from `state.json` and `publish.json` goes through `text()` and then `escapeHtml()` (`cstack/src/page/html.ts`, lines 29-32, 88, 104, 122-123). The browser check with the hostile sketch ran in the independent review, with headless Chrome from the shell, and the test server logged no request.

The `send-back` banner. The verdicts are `go`, `stop` and `send-back` (`cstack/src/run-state.ts`, line 24). `choosePageState()` gives the delivery for any verdict with the moment `after-build`, whatever its value (`cstack/src/page/html.ts`, line 54). A `stop` verdict opens a stop, so it gives the missed stop and is safe (`cstack/src/report/records.ts`, lines 54-57). A `send-back` opens no stop, and the specification says the lead session then fixes the approach (`docs/projects/agents-run-the-ticket.md`, line 129). So a file built between a send-back and the fix says "The ticket is delivered.". Scope point 6 asks for exactly this, so changing it here would change what the ticket fixes, and I do not recommend it in this branch. The better rule is to show the delivery only when the last verdict after the build is `go`. If nobody decides, the banner stays as it is, and #262, which shows the file to the maintainer, inherits it. New question, non-blocking, for the user, in English: "After the build, a `send-back` verdict still gives the banner 'The ticket is delivered.', as #255 asks. Should #262 show the delivery only when the last verdict after the build is `go`?"

The host lookup. The independent reviewer reports that a nested frame with an `https://` address inside a sketch makes Chrome resolve the host, while the policy blocks the frame and no request is sent. I did not reproduce it. Before the plan, I had accepted the same kind of leak for `<link rel="dns-prefetch">`. A lookup carries no page content, but a unique host name can act as a read receipt on a DNS server that the author controls. The criterion of the specification is met as written, because the Content Security Policy forbids every script and every network access (`docs/projects/agents-run-the-ticket.md`, line 80), and a DNS lookup is outside what such a policy controls. Rewriting the HTML of a sketch to remove such frames would break the rule that the converter never parses a sketch, so I would not do it. Safari stays untested, as before the plan. New question, non-blocking, for the user, in English: "A sketch can make the browser look up a host name, with no request sent. Do you accept this for the HTML file, or do you want a later ticket to look for a fix?"

The slow image pattern. `lineToHtml()` runs the pattern `!\[([^\]]*)\]\(([^)\s]*)\)` on every line that holds `![` when the page has visuals (`cstack/src/page/markdown.ts`, lines 166 and 188-192). This is the pattern of the page reader, which I measured before the plan as quadratic on hostile lines. `cstack page save` runs the same reader before any page is stored, so the command adds at most the same cost a second time. A fix belongs to the page reader, outside this ticket, as the review log says.

The moved place of the decisions. In the two states of a delivery, `buildPageHtml()` leaves out every line of the place "Decisions taken alone" (`cstack/src/page/html.ts`, line 101), and rebuilds it from the decision lines only (line 105). So a paragraph, a sub-list or a visual written in that place does not appear in the file in those states. The plan asked for this, and the page template puts only decision lines there. I keep it.

The pull request at the end. The independent reviewer says the link appears twice in a delivery. The place "Pull request" of the page holds the drafted title and body, not the link (`cstack/src/page/read.ts`, line 19), so what repeats is the words "Pull request", once as a heading of the page and once before the link at the end. It is cosmetic, and #262 can merge the two when it designs what the maintainer sees.

I checked security and authorization, hidden coupling, failure modes and operations, and found nothing new beyond the points above. The data model, scale beyond the inline parsing, cost and reversibility do not apply, because the command only reads the run state and rebuilds one local file each time.

## Non-blocking questions

1. "After the build, a `send-back` verdict still gives the banner 'The ticket is delivered.', as #255 asks. Should #262 show the delivery only when the last verdict after the build is `go`?" For: the user.
2. "A sketch can make the browser look up a host name, with no request sent. Do you accept this for the HTML file, or do you want a later ticket to look for a fix?" For: the user.

## Pull request

<!-- Once filled, this section holds a line "Title: <title>", then the body inside a fenced block that opens with four backticks and the word markdown and closes with four backticks. The four backticks let the body hold ordinary code blocks and headings. -->

Title: feat(cli): add cstack page html, which lays out the page of a run as one HTML file

````markdown
This adds the command `cstack page html [--run <name>]`. It builds one HTML file, `<run folder>/page.html`, from the stored page of a run, its visuals and the run state. It prints the path of that file. The maintainer opens it in a browser, even when someone else wrote the ticket that the page quotes.

The file holds everything it shows and runs nothing. Every text is escaped before any tag is added, and only links that start with `https://` stay links. Each SVG is an image with a `data:` address. Each sketch is a frame with `sandbox=""` and its content in `srcdoc`. A Content Security Policy, the first element of the head, forbids every script and every network access. The converter is written for `cstack`, so no runtime dependency was added.

The banner comes from the run state: a blocked ticket, a delivery with a missed stop, a stop for a decision, a delivery, or no banner. In a delivery, the decisions taken alone come right after the banner, and the link of the pull request comes at the end. A visual shows only on the line where the page reader found it.

Files touched: the three new modules `cstack/src/page/markdown.ts`, `cstack/src/page/html.ts` and `cstack/src/commands/page-html.ts`, with their tests, one entry each in `cstack/src/manifest.ts` and `cstack/src/cli.ts`, the count of commands in the README and its test, and a new subsection in ADR-ART-A.

The review found that the inline converter could take seconds on some hostile lines, so it was made linear, and a test now guards it. Another test checks that `cstack/package.json` gains no runtime package. A visual on a heading line now shows.

Judgment calls of the independent review:

- A sketch with a nested frame to an `https://` address still makes Chrome look up the host, although the policy blocks the request. The file blocks network requests, but not host lookups.
- Any verdict after the build gives the banner "The ticket is delivered.", a send-back verdict included. The ticket asks for this.
- In a delivery, the page still shows its own "Pull request" section, so the link from `publish.json` can appear a second time at the end.

Left as a follow-up: the image pattern of the page reader is slow on a line of 50,000 `![` marks, and the converter copies it.

The browser check ran with headless Chrome, because the Chrome tools of the harness failed. The SVG and a hostile sketch both showed, no script ran, and no request left the page.

The plan file is `docs/plans/2026-12-16-255-lay-out-the-page-and-its-visuals-as-one-html-file.md`.

## Open questions, not needed for this pull request

This pull request can be merged without these answers.

1. After the build, a `send-back` verdict still gives the banner "The ticket is delivered.", as #255 asks. Should #262 show the delivery only when the last verdict after the build is `go`? For: the user.
2. A sketch can make the browser look up a host name, with no request sent. Do you accept this for the HTML file, or do you want a later ticket to look for a fix? For: the user.

Fixes #255
````

## Documentation

- Comment on ticket #255: waiting, posted by `cstack publish` once the checks are green. It carries the link of the pull request.
- Comment on ticket #262, which builds on this one: posted. It gives the usage line, the output and the exit codes.
- ADR-ART-A, `docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md`: new subsection "The HTML file", committed in 7d71b88c. The `WHY:` comments of the three new modules name it.
- README, `README.md`: item for `cstack page html`, and the count of fifteen commands, committed in 5863763.

## Executor notes

- The installed cstack 0.7.0 has no `cstack plan section`; the unit 2 implementer got "unknown command plan" and read the plan file with sed instead.
- The browser check of unit 3 did not run: Chrome DevTools failed with "browser is already running for this profile", and Claude in Chrome was not connected. I retried once and got the same error, so the check is still open and moves to the review phases.

## Hand-off log

- 2026-12-16: executor run 1 moved the ticket to "in progress" with `cstack tracker move` and committed the plan file. It built units 1 to 5, each with its own commit. Four reviewers and the independent reviewer ran, and their fixes are committed. The comment on #262 is posted, and the comment on #255 waits for `cstack publish`. The browser check ran with headless Chrome in the independent review. Report: done.

## History

<!-- How the decisions were reached. Helpers skip this part unless their prompt says otherwise. -->

### Questions you may not be asking

Nothing needs your answer before the plan. The ticket and its CTO review already settle the security rules, and the points below stay with me.

**I will do this unless you say no.**

- The file shows a visual only on the line where the page reader found it, not wherever its name appears. Matching by name alone would show a visual twice when the page names it twice, or inside the question of a stop.
- The converter reads each line in one pass, with no pattern that can backtrack for a long time. The page quotes tickets, so one hostile line could otherwise freeze the command. A test gives the converter a line of 100,000 marks and expects an answer in under a second.
- Every value read from `state.json` and `publish.json` is escaped, the topic of a stop included. `readState()` checks only the format, so a field of the wrong type shows as text and does not crash the command.
- The browser check of the build uses a sketch that tries every way I know to reach the network. It then confirms in the developer tools that no request left the page.

**I checked it myself.**

- I opened in Chrome a page with the planned Content Security Policy and a hostile sketch. The sketch shows, its scripts are blocked, and none of 15 network attempts reached my test server.
- The answer about a page read while a save runs holds: every file is written through a rename, so no lock is needed.

**Good to know.**

- I could not drive Safari here. If Safari opens your HTML files, open the sample once there, because the network blocking inside the sketch is the one part that depends on the browser.
- The printed path lies in the folder of the run records. The hook refuses a shell command that names it, so an agent gives you the path and does not open it, as the ticket that moves the run to four phases (#262) already plans.
- The page reader that `cstack page save` already runs is slow on some hostile lines: 80,000 characters of `![` take 1.4 seconds, and the time grows with the square of the length. This ticket does not change it.

#### Details

The draft question about a page read while a save runs is blocking, and the run answered it by reading the code. I checked the evidence. Each file of the stored page goes through a temporary file and a rename (`cstack/src/page/store.ts`, line 27). `page.md` is written after every visual (line 48), and the old visuals go last (line 55). `writeFileAtomic()` names its temporary file after the process (`cstack/src/run-state.ts`, line 201). So `cstack page html` never reads half a file, and the worst case is one visual shown as missing in one file. I keep the recommendation: no lock.

The assumption that a visual shows "where the page holds `![<title>](<name>)` with a name that `readPage()` returned" should match on the pair of line and name, not on the name alone. `readPage()` returns the line of each visual. It keeps only the first line of a name that appears twice (`cstack/src/page/read.ts`, line 145), and it skips comment lines and fenced lines (line 133). A converter that matches by name would show the second occurrence too. It would also show a visual inside the question of a stop if that question names a stored visual, which the assumption about the banner forbids. Matching on the line makes the converter agree with the page reader by construction, and it needs no extra check. If nobody decides, the plan follows the wording of the assumption, which works on normal pages but shows visuals the page reader did not keep. This is a choice for the plan, not a question.

The converter is hand written and reads outside input, so its inline parsing must stay linear. A lazy pattern such as `\*\*(.+?)\*\*` restarts its scan at each opening mark, which gives a time that grows with the square of the line. A single pass that keeps a small stack of open marks avoids this. The test belongs on the converter function alone, because the command also runs `readPage()`. I measured that `readPage()` is already quadratic on hostile lines. With Node on this machine, its visual pattern `!\[([^\]]*)\]\(([^)\s]*)\)` took 89 ms on 20,000 characters of `![` and 1,438 ms on 80,000 characters. Its code-span pattern took 467 ms on 40,000 backticks. `cstack page save` runs the same reader before it stores a page, so `cstack page html` is never slower than the save that came before it. I do not propose to change the reader in this ticket. A follow-up could bound the length of a line, if the maintainer ever sees a slow save.

`readState()` checks the format and nothing else (`cstack/src/run-state.ts`, line 256). The type `Topic` (line 36) is a promise of the compiler, not a check at run time. So the converter must escape the topic, the question, the text of each verdict and of each answer, the reason of the line "no new behaviour" and the link of the pull request. A value that is not a string should show as its JSON text, so that a damaged state never crashes the command at a stop. The same holds for `publish.json`. The assumption that an unreadable `publish.json` gives exit code 3 matches `failWith()` and the other commands, so I keep it, even though it hides the page at a stop when that file is damaged.

The draft says the command reads a visual "only when it is a regular file". It should test this with `lstatSync()`, as `cstack page save` does (`cstack/src/commands/page-save.ts`, line 51), so that a symbolic link planted in `<run folder>/page/` is never followed. With `statSync()`, such a link could copy a private file of the machine into the HTML file. I also recommend that the SVG goes into its `data:` address in base64, which no quote or angle bracket of the SVG can break.

I tested the Content Security Policy of the assumptions with Chrome in headless mode, from a `file://` address. The policy was `default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'`, in a `<meta>` tag first in `<head>`. The SVG went in as a base64 `data:` address inside `<img>`. The sketch went in through `srcdoc`, escaped, in a frame with `sandbox=""`. The sketch tried an image, a stylesheet, an `@import`, a font, a background image, a prefetch, a preload, a nested frame, an object, an embed, a video poster, an audio file, an outside script, an inline script, an `onerror` handler and a `<meta http-equiv="refresh">`. A small server on `127.0.0.1` logged every request, and it received none. The console named the directive that blocked each load, which shows that the frame inherits the policy of the page. The sandbox, not the policy, blocked the scripts and the refresh. Both visuals showed, so `default-src 'none'` does not stop a `srcdoc` frame from rendering. A link clicked inside the sketch would try to load the frame from the network, and the inherited `frame-src` fallback to `'none'` blocks it, so nobody should add a `frame-src` source later. The policy does not cover a `<link rel="dns-prefetch">`, which can at most cause one DNS lookup. I accept that leak, because it carries no content and the ticket forbids network access to stop scripts and loads. Keep the policy as drafted.

I could not test Safari, because driving it needs a setting that this run may not change. WebKit is expected to give a `srcdoc` frame the policy of its parent. Even if it did not, `sandbox=""` still blocks every script there, and only loads from the network inside the sketch would remain. The browser check of the build should use the hostile sketch above and list the network requests with the developer tools, not only the console. The sample file must live outside the run folder, as the acceptance already says.

`cstack page html` prints a path inside `<git common dir>/cstack/runs/<run>/`. The hook rule of `cstack/src/hook/run-records.ts` refuses any shell command that names this folder, unless the whole call is one `cstack` command. So an agent cannot run `open` on that path. The four-phase ticket (#262, scope point 12) already gives the path to the maintainer, so nothing breaks today. A later wish to open the file for the maintainer would need its own `cstack` option, not a shell call.

The assumption that the lines of an HTML comment show as escaped text is right, and I keep it. Hiding them, as GitHub does, would hide from the maintainer text that the agents read. No page template holds comments today, so the cost is low. The body of the pull request sits in a fence of four backticks, so `scan()` sees it as a code block, and the file shows it as raw markdown. Rendering it would need a second pass of the converter on nested markdown, and nothing in the ticket asks for it.

The security rules of the file are locked by the CTO review of the ticket on 2026-12-15 and by decision 3 of the ticket cut of epic #245, and ADR-ART-A records them. I did not reopen them. I found nothing in data model lock-in, scale beyond the inline parsing, operations and cost, or reversibility, because the command only reads the run state and writes one local file that it rebuilds each time.

### Open questions and answers

The ticket, its CTO review and its two comments settle almost everything. The only point left open is a page read while a save runs, because the guide treats what happens when two processes run at once as a question that needs an answer before the plan.

- Blocking question 1, page html while a save runs. Recommended answer: no lock. Checked answer: `cstack page save` writes every file through a temporary file and a rename (`cstack/src/page/store.ts`, lines 14-32), writes `page.md` after the visuals (line 48), and removes the old visuals last (line 55). `cstack page html` writes `page.html` with `writeFileAtomic()`, whose temporary file carries the process id (`cstack/src/run-state.ts`, lines 199-204). So a reader never sees half a file, and the only race shows a removed visual as missing in one file, which the next `cstack page html` fixes.
  Answer: the user picked "Ils me conviennent (recommandé)", through the coordinator on 2026-12-16. So there is no lock, and the user also confirmed the seven negative criteria as they are.

The other open details have an obvious default. They are written under `## Decisions` as assumptions not asked.

The advice before the plan added four points that I take unless the user says no. The user picked the recommended option for each one, through the coordinator on 2026-12-16. They are now rules under `## Decisions`.

- A visual matches on the pair of line and name. Answer: "D'accord (recommandé)".
- The converter reads each line in one pass, and a test checks a line of 100,000 marks. Answer: "D'accord (recommandé)".
- Every value from `state.json` and `publish.json` is escaped, and a field of the wrong type shows as text. Answer: "D'accord (recommandé)".
- The browser check uses a hostile sketch and lists the network requests. Answer: "D'accord (recommandé)".

### Architecture options

<phase plan: the architecture blueprints, with the recommendation marked and the approach the user chose, or nothing when there was no real choice>
