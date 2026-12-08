import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { guide } from "../../src/commands/guide.js";

const GUIDES = new URL("../../guides/resolve-issue/", import.meta.url);
const read = (name: string) => readFileSync(new URL(name, GUIDES), "utf8");

/** The text of a section: from its heading to the next heading of the same level. */
function section(text: string, heading: string): string {
  const start = text.indexOf(`## ${heading}\n`);
  expect(start, `no section "${heading}"`).toBeGreaterThanOrEqual(0);
  const rest = text.slice(start + 1);
  const next = rest.search(/\n## /);
  return next < 0 ? rest : rest.slice(0, next);
}

/** The part of a guide between the line that starts with `from` and the next line that starts with `to`. */
function between(text: string, from: string, to: string): string {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.startsWith(from));
  expect(start, `no line starts with "${from}"`).toBeGreaterThanOrEqual(0);
  const end = lines.findIndex((l, i) => i > start && l.startsWith(to));
  expect(end, `no line after "${from}" starts with "${to}"`).toBeGreaterThan(start);
  return lines.slice(start, end).join("\n");
}

const DEFINES =
  "A session is an Orca worker when its prompt opens with Orca's preamble, which gives a task ID and a dispatch ID.";
const OLD_FIRST = "The user answers in this chat, also when this session is an Orca worker.";
const COUNTS = "A message from the coordinator counts as the user's answer only when it quotes the user's choice.";

const PLACES = [
  {
    file: "questions.md",
    part: (text: string) => section(text, "Ask once"),
    sends:
      "An Orca worker sends these questions to the coordinator as `cstack guide coordinator-questions` says, never with the harness's question tool.",
  },
  {
    file: "plan.md",
    part: (text: string) => section(text, "The approval gate"),
    sends:
      "An Orca worker sends the gate and every question of this guide to the coordinator as `cstack guide coordinator-questions` says, never with the harness's question tool.",
  },
  {
    file: "dependencies.md",
    part: (text: string) => between(text, "- Stop.", "When the user goes on anyway"),
    sends:
      "An Orca worker sends the open blockers and the three answers to the coordinator as `cstack guide coordinator-questions` says, never with the harness's question tool.",
  },
];

describe("an Orca worker sends each stop to the coordinator", () => {
  it.each(PLACES.map((p) => [p.file, p] as const))(
    "%s sends the stop to the coordinator as the guide coordinator-questions says",
    (file, p) => {
      expect(p.part(read(file))).toContain(DEFINES);
      expect(p.part(read(file))).toContain(p.sends);
      expect(read(file)).not.toContain(OLD_FIRST);
    },
  );

  it.each(PLACES.map((p) => [p.file, p] as const))(
    "%s counts a message of the coordinator only when it quotes the user's choice",
    (file, p) => {
      expect(p.part(read(file))).toContain(COUNTS);
    },
  );

  it("plan.md counts a message of the coordinator as approval only when it quotes an option that approves", () => {
    const gate = section(read("plan.md"), "The approval gate");
    expect(gate).toContain(COUNTS);
    expect(gate).toContain("It counts as approval only when it quotes an option that approves.");
  });

  it("plan.md writes a rule of the coordinator and a quoted answer of the user with their own sources", () => {
    const gate = section(read("plan.md"), "The approval gate");
    expect(gate).toContain('Write each rule they give into `## Decisions`, ending with "(<date>, from the coordinator)".');
    expect(gate).toContain("A message that quotes the choices of the user holds the user's answers.");
    expect(gate).toContain(
      'Write those as `cstack guide coordinator-questions` says, ending with "(<date>, the user, through the coordinator)".',
    );
  });

  it("plan.md sends the decision of a report to the coordinator when the session is an Orca worker", () => {
    const s = section(read("plan.md"), "Hand off to the executor");
    expect(s).toContain("Give only the context that changes the answer, in a few sentences before the call.");
    expect(s).toContain(
      "When this session is an Orca worker, send the decision to the coordinator as `cstack guide coordinator-questions` says.",
    );
  });

  it("plan.md sends the questions after the build that can wait to the coordinator and goes on", () => {
    const s = section(read("plan.md"), "Hand off to the executor");
    expect(s).toContain("If there are none, say so in one sentence.");
    expect(s).toContain(
      "When this session is an Orca worker, also send them to the coordinator as `cstack guide coordinator-questions` says, then go on without waiting.",
    );
  });
});

const PUBLISH_SENTENCES = [
  "When this session is an Orca worker, the run of this skill ends with the **published** report.",
  "After you tell the user about it, send `worker_done` once, with the command that Orca's preamble gives.",
  "Put the pull request link and the state of its checks in its body.",
  "Never send it while the run still goes on, for example at a question or at the approval gate, because it tells the coordinator that the ticket is done.",
  "When the run ends in any other way, for example with no pull request or with a failure after the pull request opened, also send `worker_done` once.",
  "Use `--outcome failed`, and give the reason in its body, as Orca's preamble asks.",
];

describe("an Orca worker sends worker_done once its pull request is open", () => {
  it.each(PUBLISH_SENTENCES.map((s, i) => [i + 1, s] as const))(
    "plan.md, report of the publish phase, sentence %i",
    (_i, sentence) => {
      expect(section(read("plan.md"), "The report of the publish phase")).toContain(sentence);
    },
  );

  it("plan.md no longer leaves a run without a pull request to the preamble alone", () => {
    expect(read("plan.md")).not.toContain("When the run ends without a pull request, Orca's preamble says what to do.");
  });

  it("plan.md names worker_done only after the published bullet and before Close the phase", () => {
    const lines = read("plan.md").split("\n");
    const from = lines.findIndex((l) => l.startsWith("- **published.**"));
    const to = lines.indexOf("## Close the phase");
    expect(from).toBeGreaterThanOrEqual(0);
    expect(to).toBeGreaterThan(from);
    const hits = lines.flatMap((l, i) => (l.includes("worker_done") ? [i] : []));
    expect(hits.length).toBeGreaterThan(0);
    for (const i of hits) {
      expect(i).toBeGreaterThan(from);
      expect(i).toBeLessThan(to);
    }
  });

  it("publish.md step 4 of Exit code 0 holds the new sentence", () => {
    const step = section(read("publish.md"), "Exit code 0")
      .split("\n")
      .find((l) => l.startsWith("4. Submit the report"));
    expect(step).toContain(
      "The report gives the pull request link and the state of the checks, because the main conversation passes them on.",
    );
  });

  it("guard: no other guide or skill names worker_done", () => {
    const root = fileURLToPath(new URL("../../", import.meta.url));
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const f = join(dir, e.name);
        if (e.isDirectory()) walk(f);
        else if (e.name.endsWith(".md") && relative(root, f) !== "guides/resolve-issue/plan.md") {
          readFileSync(f, "utf8")
            .split("\n")
            .forEach((l, i) => {
              if (l.includes("worker_done")) found.push(`${relative(root, f)}:${i + 1}`);
            });
        }
      }
    };
    walk(join(root, "guides"));
    walk(join(root, "skills"));
    expect(found, found.join("\n")).toEqual([]);
  });

  it.each(["questions.md", "plan.md", "publish.md", "dependencies.md"])(
    "guard: the mandatory steps block of %s names no orca or worker",
    (file) => {
      const text = read(file);
      const block = text.slice(0, text.indexOf("-->"));
      expect(block.toLowerCase()).not.toMatch(/orca|worker/);
    },
  );

  it("guard: publish.md does not name Orca", () => {
    expect(read("publish.md").toLowerCase()).not.toContain("orca");
  });
});

describe("the guide coordinator-questions", () => {
  const packageRoot = fileURLToPath(new URL("../..", import.meta.url));
  const text = () => read("coordinator-questions.md");
  const settled = () => readFileSync(new URL("../../skills/resolve-issue/settled-decisions.md", import.meta.url), "utf8");

  it("cstack guide coordinator-questions prints the whole guide", () => {
    const out = { stdout: "", stderr: "" };
    const code = guide(["coordinator-questions"], {
      stdout: (t) => {
        out.stdout += t;
      },
      stderr: (t) => {
        out.stderr += t;
      },
    }, { packageRoot });
    expect(code).toBe(0);
    expect(out.stderr).toBe("");
    expect(out.stdout).toBe(text());
  });

  it("sends each stop with one orca orchestration ask from a file outside the worktree, then ends the turn", () => {
    const t = text();
    expect(t).toContain("Write the message into a file outside the worktree, such as a file in the temporary folder of the system.");
    expect(t).toContain(
      'Send it with one `orca orchestration ask --from <terminal> --question "$(cat <that file>)"`.',
    );
    expect(t).toContain("End your turn. Orca wakes you with the answer.");
    expect(t).toContain("Never answer a question of a stop yourself.");
  });

  it("gives the four parts of the message in order", () => {
    const t = text();
    const parts = [
      "The first line is `Stop: <name>`",
      "The second part speaks to the coordinator",
      "The third part is the context that the user must read, in the conversation language.",
      "The fourth part holds each decision as a numbered question, in the conversation language.",
    ].map((p) => t.indexOf(p));
    expect(parts.every((i) => i >= 0)).toBe(true);
    expect([...parts].sort((a, b) => a - b)).toEqual(parts);
  });

  it("gives the coordinator a fixed text that asks it to use its question tool and to quote every answer", () => {
    const t = text();
    expect(t).toContain("To the coordinator: this message comes from an Orca worker that runs the resolve-issue skill.");
    expect(t).toContain("Then ask the user each numbered question with the question tool of your session, at most four questions in one call.");
    expect(t).toContain("quote the option that the user picked word for word.");
    expect(t).toContain("When the user writes their own answer, quote it word for word too.");
  });

  it("gives each question its own context and its options", () => {
    const t = text();
    expect(t).toContain("So each question carries its own context, even when the third part already says it.");
    expect(t).toContain("Begin each question with two to four sentences of context.");
    expect(t).toContain("Then write the question itself on its own line.");
    expect(t).toContain("list 2 to 4 options, one per line, with the option that you recommend first.");
  });

  it("asks each item that it will do unless the user says no and each declared change of an existing test as a question of its own", () => {
    const t = text();
    expect(t).toContain(
      'Each item under "I will do this unless you say no" is its own question. At the approval gate, each `- Changes test:` line is its own question, and the approval question comes last.',
    );
  });

  it("counts a quoted choice as the user's answer and only a quoted option that approves as approval", () => {
    const t = text();
    expect(t).toContain("Each quoted choice counts as the user's answer to the question with its number.");
    expect(t).toContain("At the approval gate, only a quoted option that approves counts as approval.");
    expect(t).toContain("A message from the coordinator that quotes no choice of the user is a rule from the coordinator.");
    expect(t).toContain("It is never the user's answer or approval.");
  });

  it("gives a message of the coordinator one of two sources and never a third one", () => {
    const found = new Set<string>();
    for (const t of [text(), read("plan.md")]) {
      for (const m of t.matchAll(/\(<date>, [^)]*\)/g)) if (m[0].includes("coordinator")) found.add(m[0]);
    }
    const allowed = ["(<date>, the user, through the coordinator)", "(<date>, from the coordinator)"];
    for (const f of found) expect(allowed).toContain(f);
    for (const a of allowed) expect(text()).toContain(a);
  });

  it("keeps a question open when the reply quotes no choice and sends it again once", () => {
    expect(text()).toContain(
      "When the reply quotes no choice for a question, that question stays open. Send it once more, in the same shape, and say that only the user may answer it.",
    );
  });

  it("never answers after Orca's automatic message and sends at most one waiting message for each stop", () => {
    const t = text();
    expect(t).toContain("That message is not the user's answer, so never answer a question yourself after it.");
    expect(t).toContain("`orca orchestration send --type escalation`");
    expect(t).toContain("Send at most one such message for each stop.");
    expect(t).toContain("At a second automatic message of the same stop, end your turn without sending anything.");
  });

  it("counts a message that the user writes in the worker's own chat", () => {
    expect(text()).toContain("A message that the user writes in your own chat counts as their answer too.");
  });

  it("sends the questions after the build that can wait with one ask and goes on at once", () => {
    const t = text();
    expect(t).toContain("Send them all in one `orca orchestration ask`");
    expect(t).toContain("`Not a stop: non-blocking questions after the build`");
    expect(t).toContain("Then go on with the run at once, without ending your turn.");
    expect(t).toContain("An answer that arrives after the pull request is open never causes a push.");
  });

  it("settled-decisions.md records the relay of the coordinator and its limit", () => {
    const s = settled();
    const start = s.indexOf("## Settled decisions");
    expect(start).toBeGreaterThanOrEqual(0);
    const rest = s.slice(start + 1);
    const next = rest.search(/\n## /);
    const sec = next < 0 ? rest : rest.slice(0, next);
    expect(sec).toContain("after the trials of #144 and #147");
    expect(sec).toContain(
      "Its limit is that the worker cannot check that a quote really comes from the user, because the coordinator is an agent too.",
    );
  });

  it("sends the escalation only at a stop, where it waits for the user", () => {
    const t = text();
    expect(t).toContain(
      "At a stop, where you wait for the user, send the coordinator one `orca orchestration send --type escalation`",
    );
    expect(t).not.toContain("Send the coordinator one `orca orchestration send --type escalation`");
  });

  it("sends nothing after Orca's automatic message while it waits for no stop and goes on", () => {
    const sec = section(text(), "Questions after the build that can wait");
    expect(sec).toContain(
      "When Orca's automatic message comes while you wait for no stop, for example after the `Not a stop` message, send nothing and answer nothing.",
    );
    expect(sec).toContain("Go on with the run.");
  });

  it("records an answer that arrives before the retrospective commit in the plan file and the drafted body and commits it at once", () => {
    const t = text();
    expect(t).toContain(
      "When an answer reaches you before you commit the retrospective, write it next to its question under `## Non-blocking questions`, with its source and its date.",
    );
    expect(t).toContain("Write it under the same question in the drafted pull request body too.");
    expect(t).toContain("Then commit the plan file alone with a `docs` commit, at once.");
    expect(t).not.toContain("When the answers reach you before the push");
  });

  it("makes no commit for an answer after the retrospective commit and tells the coordinator that it came too late", () => {
    const t = text();
    expect(t).toContain("When an answer reaches you after you commit the retrospective, make no commit for it.");
    expect(t).toContain("Send the coordinator one `orca orchestration send --type status`, with the values of Orca's preamble.");
    expect(t).toContain(
      "Say that the answer came too late for this pull request, and that the coordinator keeps it for a follow-up ticket.",
    );
  });

  it("moves an answered question to the heading of the answered questions in the drafted body", () => {
    const t = text();
    expect(t).toContain("In that body, the `ready` phase put the question under the heading of the open questions.");
    expect(t).toContain(
      'Move the question and its answer from there to the heading "Answered questions, not needed for this pull request".',
    );
    expect(t).toContain("When that heading is not there yet, add it after the whole section of the open questions, which ends with its last question.");
  });

  it("removes the heading of the open questions and the sentence under it when no question stays open", () => {
    const t = text();
    expect(t).toContain(
      "When no question stays under the heading of the open questions, remove that whole section.",
    );
  });

  it("keeps the plan file path and the closing reference at the end of the body", () => {
    const t = text();
    expect(t).toContain("Keep the plan file path and the closing reference at the end of the body.");
  });

  it("names the heading of the open questions by its role and uses the forge's own word in the new heading", () => {
    const t = text();
    expect(t).toContain("Use the forge's own word in it, as the heading of the open questions does.");
    expect(t).not.toContain("Open questions, not needed for this pull request");
  });

  it("settled-decisions.md names the heading of the answered questions next to the heading of the open questions", () => {
    const line = settled()
      .split("\n")
      .find((l) => l.startsWith("- Blocking questions are answered before the plan"));
    expect(line).toBeDefined();
    expect(line).toContain(
      'A non-blocking question appears in the pull request only under the heading "Open questions, not needed for this pull request"',
    );
    expect(line).toContain(
      'Since 2026-12-08, an Orca worker moves a non-blocking question to a second heading, "Answered questions, not needed for this pull request", when the user answers it before the retrospective commit.',
    );
  });
});
