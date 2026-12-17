import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { guide } from "../../src/commands/guide.js";
import { orcaWorkerSentences } from "../helpers/orca-workers.js";

const GUIDES = new URL("../../guides/resolve-issue/", import.meta.url);
const read = (name: string) => readFileSync(new URL(name, GUIDES), "utf8");

const DEFINES =
  "A session is an Orca worker when its prompt opens with Orca's preamble, which gives a task ID and a dispatch ID.";
const COUNTS = "A message from the coordinator counts as the user's answer only when it quotes the user's choice.";
const SENDS =
  "An Orca worker sends each stop to the coordinator as `cstack guide coordinator-questions` says, never with the harness's question tool.";

describe("an Orca worker sends each stop to the coordinator", () => {
  it("check.md sends the stop to the coordinator as the guide coordinator-questions says", () => {
    expect(read("check.md")).toContain(DEFINES);
    expect(read("check.md")).toContain(SENDS);
  });

  it("check.md counts a message of the coordinator only when it quotes the user's choice", () => {
    expect(read("check.md")).toContain(COUNTS);
  });

  it("build.md holds none of these sentences, and check.md is their one place", () => {
    for (const sentence of [DEFINES, SENDS, COUNTS]) {
      expect(read("build.md")).not.toContain(sentence);
      expect(read("check.md")).toContain(sentence);
    }
  });

  it("check.md names no Orca worker to start", () => {
    expect(orcaWorkerSentences(read("check.md"))).toEqual([]);
  });

  it("coordinator-questions.md starts with the reader and no longer defines an Orca worker", () => {
    const t = read("coordinator-questions.md");
    expect(t.split("\n").slice(1).join("\n").trimStart()).toMatch(/^You read this guide when this session is an Orca worker/);
    expect(t).not.toContain(DEFINES);
  });
});

describe("worker_done", () => {
  it("guard: no other guide or skill names worker_done", () => {
    const root = fileURLToPath(new URL("../../", import.meta.url));
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const f = join(dir, e.name);
        if (e.isDirectory()) walk(f);
        else if (e.name.endsWith(".md") && relative(root, f) !== "guides/resolve-issue/deliver.md") {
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

  it("deliver.md reports the end of the run with worker_done, only for an Orca worker", () => {
    const text = read("deliver.md");
    expect(text).toContain("## Report the end of the run");
    expect(text).toContain("When this session is an Orca worker, report the end with `worker_done`, whatever the ending.");
    expect(text).toContain("give the path of the retrospective, and say what the user still has to do.");
  });

  it("deliver.md names no Orca worker to start", () => {
    expect(orcaWorkerSentences(read("deliver.md"))).toEqual([]);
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

  it("counts a quoted choice as the user's answer and a message with no quoted choice as a rule", () => {
    const t = text();
    expect(t).toContain("Each quoted choice counts as the user's answer to the question with its number.");
    expect(t).toContain("A message from the coordinator that quotes no choice of the user is a rule from the coordinator.");
    expect(t).toContain("It is never the user's answer.");
  });

  it("gives a message of the coordinator one of two sources and never a third one", () => {
    const found = new Set<string>();
    for (const t of [text(), read("check.md")]) {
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

  it("lists the five stops of the run", () => {
    expect(text()).toContain(
      "The stops are the verdict `stop` of the CTO advisor before the code, a CTO advisor that failed, a blocked ticket, a stop of the builder, and a missed stop that the CTO advisor finds after the build.",
    );
  });

  it("no longer records an answer here and names no plan file, approval gate or question round", () => {
    const t = text();
    expect(t).not.toContain("Record it with `cstack report submit answer");
    for (const old of ["plan file", "approval gate", "question round", "Non-blocking questions", "I will do this unless you say no"]) {
      expect(t, old).not.toContain(old);
    }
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

  it("settled-decisions.md keeps a question for a person outside the run out of the pull request", () => {
    const line = settled()
      .split("\n")
      .find((l) => l.startsWith("- A question for a person outside the run never goes into the text of the pull request."));
    expect(line).toBeDefined();
    expect(line).toContain("(settled 2026-10-22,");
    expect(line).toContain("This rule is stricter on purpose, because since 2026-12-15 the pull request opens before the maintainer reads the page.");
    expect(line).toContain("It protects the user from questions sent in their name without their knowledge.");
  });
});
