import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PHASES,
  PLANNING_PHASES,
  checkPhaseList,
  type Phase,
  type PhaseContext,
  type PhaseName,
  noGoneCommit,
} from "../src/phases.js";
import { readPlan } from "../src/plan/read.js";
import type { ReviewerReport } from "../src/report/reports.js";

const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/plans/${name}.md`, import.meta.url), "utf8");

const PASSING_REVIEWER_REPORT: ReviewerReport = {
  path: "/run/reports/passing.json",
  report: { kind: "independent-review", text: "Nothing to change.", time: "2026-11-19T08:00:00.000Z", commit: "a".repeat(40), tests: "no test commands" },
  changedSince: [],
};

function context(text: string, overrides: Partial<PhaseContext> = {}): PhaseContext {
  return { plan: readPlan(text), commits: { units: {}, invalid: [] }, doneAt: {}, fileOnTarget: () => ({ ref: "main", state: "exists" }), commitOnBranch: () => ({ ref: "main", state: "kept" }), reviewerReport: () => PASSING_REVIEWER_REPORT, ...overrides };
}
const phase = (name: PhaseName) => PHASES.find((p) => p.name === name)!;
const answered = (text: string) => text.replace("- Answer: open", "- Answer: Yes. The maintainer, 2026-11-19.");

describe("the phase list", () => {
  it("has the fifteen phases in order, with their places and dependencies", () => {
    expect(PHASES.map((p) => [p.name, p.today, p.runsIn, p.dependsOn])).toEqual([
      ["ticket", "0 and 1", "main conversation", []],
      ["dependencies", "2", "main conversation", ["ticket"]],
      ["code-map", "3", "main conversation", ["dependencies"]],
      ["questions", "4", "main conversation", ["code-map"]],
      ["plan", "5", "main conversation", ["questions"]],
      ["build", "6", "executor", ["plan"]],
      ["review", "7", "executor", ["build"]],
      ["independent-review", "8", "executor", ["review"]],
      ["update-branch", "9", "executor", ["independent-review"]],
      ["document", "10.3", "executor", ["update-branch"]],
      ["briefing", "10.1", "executor", ["document"]],
      ["after-build-questions", "10.2", "executor", ["briefing"]],
      ["ready", "10.4", "executor", ["after-build-questions"]],
      ["retro", "11", "main conversation", []],
      ["publish", "12", "executor", ["ready", "retro"]],
    ]);
  });

  it("names the five planning phases", () => {
    expect(PLANNING_PHASES).toEqual(["ticket", "dependencies", "code-map", "questions", "plan"]);
  });

  it("passes its own checks", () => {
    expect(checkPhaseList(PHASES)).toEqual([]);
  });

  it("fails when briefing does not depend on document", () => {
    const list = PHASES.map((p) => (p.name === "briefing" ? { ...p, dependsOn: ["update-branch" as PhaseName] } : p));
    expect(checkPhaseList(list).join("\n")).toContain("briefing");
  });

  it("fails on an unknown dependency, a wrong order, a cycle and a bad name", () => {
    const base = (name: string, dependsOn: string[]) =>
      ({ name, today: "x", runsIn: "executor", dependsOn }) as unknown as Phase;
    expect(checkPhaseList([base("a", ["zzz"])]).join()).toContain("zzz");
    expect(checkPhaseList([base("a", ["b"]), base("b", [])]).join()).toContain("before");
    expect(checkPhaseList([base("a", ["b"]), base("b", ["a"])]).join()).toContain("cycle");
    expect(checkPhaseList([base("Bad Name", [])]).join()).toContain("Bad Name");
  });
});

describe("the done checks and start conditions", () => {
  it("plan fails while a blocking question is open and passes when answered", () => {
    const text = fixture("approved");
    expect(phase("plan").start).toBeUndefined();
    expect(phase("plan").done!(context(text))).not.toEqual([]);
    expect(phase("plan").done!(context(answered(text)))).toEqual([]);
  });

  const withAnswer = (answer: string) => fixture("approved").replace(/(### Question 2: Which name[\s\S]*?- Answer: )open/, `$1${answer}`);
  const refusal = "Blocking question 2 (Which name) is still open.";
  const check = (answer: string) => phase("questions").done!(context(withAnswer(answer))).filter((m) => m.includes("Blocking question 2"));

  it("questions refuses an answer without a real date and names its question", () => {
      for (const answer of ["open", "open, sent to the data team", "Yes, long. The maintainer.", "", "Yes, long. The maintainer, 2026-02-30."]) {
        expect(check(answer).join("\n"), answer).toContain(refusal);
      }
      expect(check("Yes, long. The maintainer, 2026-11-18.")).toEqual([]);
    });

  it("questions closes when the answer holds a real date anywhere, and refuses the same answer without it", () => {
      const dated: Array<[string, string]> = [
        ["Yes, long. The maintainer, 2026-11-18.", "Yes, long. The maintainer."],
        ["Yes (decided on 2026-11-18), long.", "Yes (decided), long."],
        ["Open the file read-only. The user, 2026-12-08.", "Open the file read-only. The user."],
        ["open, sent to the data team on 2026-12-07.", "open, sent to the data team."],
      ];
      for (const [withDate, without] of dated) {
        expect(check(withDate), withDate).toEqual([]);
        expect(check(without).join("\n"), without).toContain(refusal);
      }
    });

  describe("the changes to what the ticket fixes", () => {
    const withChanges = (text: string, lines: string[]) =>
      text.replace("## Changes to what the ticket fixes\n\nnone", `## Changes to what the ticket fixes\n\n${lines.join("\n")}`);
    const lineOf = (text: string, needle: string) => text.split("\n").findIndex((l) => l === needle) + 1;
    const doneOf = (text: string) => phase("plan").done!(context(text));

    it("plan refuses a change whose blocking question does not exist", () => {
      const change = "- The flag is long. Blocking question: 3";
      const text = withChanges(answered(fixture("approved")), [change]);
      expect(doneOf(text)).toContain(
        `The change at line ${lineOf(text, change)} of the plan: blocking question 3 does not exist.`,
      );
    });

    it("plan refuses a change whose blocking question is still open", () => {
      const change = "- The name is short. Blocking question: 2";
      const text = withChanges(fixture("approved"), [change]);
      expect(doneOf(text)).toContain(
        `The change at line ${lineOf(text, change)} of the plan: blocking question 2 has no answer yet.`,
      );
    });

    it("plan refuses a change whose blocking question has an empty answer", () => {
      const change = "- The name is short. Blocking question: 2";
      const text = withChanges(fixture("approved").replace("- Answer: open", "- Answer: "), [change]);
      expect(doneOf(text)).toContain(
        `The change at line ${lineOf(text, change)} of the plan: blocking question 2 has no answer yet.`,
      );
    });

    it("plan passes a change whose blocking question is answered", () => {
      const one = "- The flag is long. Blocking question: 1";
      const two = "- The name is short. Blocking question: 2";
      const base = answered(fixture("approved"));
      expect(doneOf(withChanges(base, [one]))).toEqual([]);
      const text = withChanges(fixture("approved"), [one, two]);
      const messages = doneOf(text).filter((m) => m.startsWith("The change at line"));
      expect(messages).toEqual([
        `The change at line ${lineOf(text, two)} of the plan: blocking question 2 has no answer yet.`,
      ]);
    });
  });

  describe("the negative criteria", () => {
    const rules = ["1. The first rule holds.", "2. The second rule holds.", "3. The third rule holds."].join("\n");
    const sentence = (k: number) =>
      `Negative criterion ${k} is covered by no unit. Add a \`- Negative criterion ${k}:\` line to the unit whose test proves it.`;
    const base = () => answered(fixture("approved")).replace("## Negative criteria\n\nnone", `## Negative criteria\n\n${rules}`);
    const after = (text: string, test: string, lines: string[]) =>
      text.replace(test, `${test}\n${lines.join("\n")}`);
    const unit1 = "- Test: `test/a1.test.ts`: the case 1 fails";
    const unit3 = "- Test: `test/a3.test.ts`: the case 3 fails";
    const doneOf = (text: string) => phase("plan").done!(context(text));

    it("plan names each negative criterion that no unit covers", () => {
      const text = after(base(), unit1, ["- Negative criterion 2: the case 1 fails"]);
      expect(doneOf(text)).toEqual([sentence(1), sentence(3)]);
    });

    it("plan passes when every negative criterion is covered by a unit", () => {
      const one = after(base(), unit1, ["- Negative criterion 1: the case 1 fails", "- Negative criterion 2: the case 1 fails"]);
      expect(doneOf(after(one, unit3, ["- Negative criterion 3: the case 3 fails"]))).toEqual([]);
      expect(doneOf(one)).toEqual([sentence(3)]);
    });
  });

  describe("the declared test files", () => {
    const declared = (lines1: string[], lines3: string[] = []) => {
      let text = answered(fixture("approved"))
        .replace("- Files: `src/a1.ts`, `test/a1.test.ts`", "- Files: `src/a1.ts`, `test/a1.test.ts`, `test/old.test.ts`")
        .replace("- Test: `test/a1.test.ts`: the case 1 fails", `- Test: \`test/a1.test.ts\`: the case 1 fails\n${lines1.join("\n")}`);
      if (lines3.length > 0) {
        text = text.replace("- Test: `test/a3.test.ts`: the case 3 fails", `- Test: \`test/a3.test.ts\`: the case 3 fails\n${lines3.join("\n")}`);
      }
      return text;
    };
    const lineOf = (text: string, needle: string) => text.split("\n").findIndex((l) => l === needle) + 1;
    const run = (text: string, answer: (path: string) => { ref: string; state: "exists" | "missing" | "unreadable" }) => {
      const asked: string[] = [];
      const problems = phase("plan").done!(
        context(text, { fileOnTarget: (path) => (asked.push(path), answer(path)) }),
      );
      return { asked, problems };
    };
    const oldLine = "- Changes test: `test/old.test.ts` — the file goes away";
    const a1Line = "- Changes test: `test/a1.test.ts`: the case 1 fails — the rule moves";

    it("plan refuses a declared test file that does not exist on the target branch", () => {
      const text = declared([a1Line, oldLine]);
      const { problems } = run(text, (path) => ({ ref: "origin/main", state: path === "test/old.test.ts" ? "missing" : "exists" }));
      expect(problems).toEqual([
        `The declared test file \`test/old.test.ts\` at line ${lineOf(text, oldLine)} of the plan does not exist on \`origin/main\`. A \`- Changes test:\` line names a test that exists before the change. If the file is new on the target branch, fetch it and run \`cstack next --done plan\` again.`,
      ]);
    });

    it("plan refuses a declared test file when the target branch cannot be read", () => {
      const text = declared([oldLine]);
      const { problems } = run(text, () => ({ ref: "nowhere", state: "unreadable" }));
      expect(problems).toEqual([
        `The declared test file \`test/old.test.ts\` at line ${lineOf(text, oldLine)} of the plan cannot be checked, because cstack cannot read the target branch \`nowhere\`. Check the \`Target branch\` line, fetch the branch and run \`cstack next --done plan\` again.`,
      ]);
    });

    it("plan asks the target branch only about the declared test files", () => {
      const a3Line = "- Changes test: `test/a3.test.ts` — the file is rewritten";
      const { asked, problems } = run(declared([a1Line, oldLine], [a3Line]), () => ({ ref: "main", state: "exists" }));
      expect(asked).toEqual(["test/a1.test.ts", "test/old.test.ts", "test/a3.test.ts"]);
      expect(problems).toEqual([]);
      expect(run(answered(fixture("approved")), () => ({ ref: "main", state: "exists" })).asked).toEqual([]);
    });
  });

  it("plan fails when the status is not approved", () => {
    const text = answered(fixture("approved")).replace("Status: approved", "Status: draft");
    expect(phase("plan").done!(context(text))).not.toEqual([]);
  });

  it("build fails for a unit without a commit and passes with a commit or a Blocked line", () => {
    const text = fixture("approved");
    expect(phase("build").done!(context(text, { commits: { units: { 1: ["a"] }, invalid: [] } }))).toEqual([
      expect.stringContaining("Unit 2"),
    ]);
    // Unit 3 has a Blocked line, so it needs no commit.
    const all = { units: { 1: ["a"], 2: ["b"] }, invalid: [] };
    expect(phase("build").done!(context(text, { commits: all }))).toEqual([]);
  });

  it("ready needs the Pull request, Executor notes and Hand-off log sections", () => {
    expect(phase("ready").done!(context(fixture("approved"))).length).toBe(3);
    expect(phase("ready").done!(context(fixture("ready-for-review")))).toEqual([]);
  });

  it("publish needs the retro to be done after the last accepted done report", () => {
    const text = fixture("approved");
    const at = (retro: string | undefined) =>
      context(text, { doneAt: retro ? { retro } : {}, lastAcceptedDoneReportAt: "2026-11-18T10:00:00+01:00" });
    expect(phase("publish").start!(at("2026-11-18T09:00:00+01:00"))).not.toEqual([]);
    expect(phase("publish").start!(at(undefined))).not.toEqual([]);
    expect(phase("publish").start!(at("2026-11-18T11:00:00+01:00"))).toEqual([]);
  });

  describe("the independent review entry", () => {
    const MESSAGE =
      'Review log has no line that starts with "Independent review:". Add that line to the Review log, followed by the findings of the independent review or by the word none.';
    const PATH_LINE = `The newest report of the independent reviewer is saved in ${PASSING_REVIEWER_REPORT.path}. Read it with the Read tool.`;
    const withLog = (lines: string[], text = fixture("approved")) =>
      text.replace("## Review log\n\n<!-- later -->", "## Review log\n\n" + lines.join("\n"));

    it("independent-review refuses a Review log that holds only the entries of the review phase", () => {
      const text = withLog(["The review found nothing to change."]);
      expect(phase("independent-review").done?.(context(text)) ?? []).toEqual([MESSAGE, PATH_LINE]);
    });

    it("independent-review closes with the line Independent review: none", () => {
      const text = withLog(["The review found nothing to change.", "", "Independent review: none"]);
      expect(phase("independent-review").done!(context(text))).toEqual([]);
    });

    it("independent-review closes with the findings below the line", () => {
      const text = withLog([
        "The review found nothing to change.",
        "",
        "Independent review:",
        "- Fixed the refusal message in commit abc1234.",
      ]);
      expect(phase("independent-review").done!(context(text))).toEqual([]);
    });

    it("independent-review refuses the older forms of the entry", () => {
      const text = withLog(["Independent review (phase 8): none", "- Independent review: none"]);
      expect(phase("independent-review").done?.(context(text)) ?? []).toEqual([MESSAGE, PATH_LINE]);
    });

    it("independent-review does not count the line inside a comment", () => {
      const text = withLog(["The review found nothing to change.", "<!-- Independent review: none -->"]);
      expect(phase("independent-review").done?.(context(text)) ?? []).toEqual([MESSAGE, PATH_LINE]);
    });

    it("independent-review does not count the line in another section", () => {
      const text = withLog(["The review found nothing to change."]).replace(
        "## Executor notes\n\n<!-- later -->",
        "## Executor notes\n\nIndependent review: none",
      );
      expect(phase("independent-review").done?.(context(text)) ?? []).toEqual([MESSAGE, PATH_LINE]);
    });
  });

  describe("the commits that the logs name", () => {
    const withLogs = (review: string[], handOff: string[], briefing: string[] = []) =>
      fixture("approved")
        .replace("## Review log\n\n<!-- later -->", "## Review log\n\n" + review.join("\n"))
        .replace("## Briefing\n\n<!-- later -->", "## Briefing\n\n" + briefing.join("\n"))
        .replace("## Hand-off log\n\n<!-- later -->", "## Hand-off log\n\n" + handOff.join("\n"));
    const ask = (text: string, answers: Record<string, "kept" | "gone" | "not-a-commit" | "unreadable"> = {}) => {
      const asked: string[] = [];
      const problems = noGoneCommit(
        context(text, {
          commitOnBranch: (word) => {
            asked.push(word);
            return { ref: "origin/main", state: answers[word] ?? "kept" };
          },
        }),
      );
      return { asked, problems };
    };

    it("refuses a gone commit of the Review log with the words that say how to fix it", () => {
      const { problems } = ask(withLogs(["Fixed in abc1234."], []), { abc1234: "gone" });
      expect(problems).toEqual([
        "Review log names the commit `abc1234`, which is on neither the branch nor `origin/main`. Under `## Review log`, replace `abc1234` with the hash that the same commit has after the rebase, or delete it when the rebase dropped that commit. `git log --oneline origin/main..HEAD` lists the commits of the branch.",
      ]);
    });

    it("says when it cannot read the target branch", () => {
      const { problems } = ask(withLogs([], ["Done in abc1234."]), { abc1234: "unreadable" });
      expect(problems).toEqual([
        "Hand-off log names the commit `abc1234`, which is not on the branch, and cstack cannot read the target branch `origin/main` to check it. Check the `Target branch` line of the plan, fetch the branch, and run the same command again.",
      ]);
    });

    it("names each gone word once per section, the Review log first, in the order of first appearance", () => {
      const text = withLogs(["bbbbbbb then aaaaaaa then bbbbbbb"], ["aaaaaaa and ccccccc and aaaaaaa"]);
      const { asked, problems } = ask(text, { aaaaaaa: "gone", bbbbbbb: "gone", ccccccc: "gone" });
      expect(asked).toEqual(["bbbbbbb", "aaaaaaa", "aaaaaaa", "ccccccc"]);
      expect(problems.map((line) => line.split("`")[1] + "@" + line.split(" ")[0])).toEqual([
        "bbbbbbb@Review",
        "aaaaaaa@Review",
        "aaaaaaa@Hand-off",
        "ccccccc@Hand-off",
      ]);
    });

    it("asks only about the words of 7 to 40 hexadecimal characters of the two logs, outside comments", () => {
      const seven = "1234567";
      const forty = "a".repeat(40);
      const text = withLogs(
        [`${seven} ${forty}`, "```", "fedcba9 in a fence", "```", "abcdef 6chars", "b".repeat(41), "abc1234x glued", "<!-- 9999999 -->"],
        ["ABCDEF1 upper"],
        ["8888888 in the briefing"],
      );
      expect(ask(text).asked).toEqual([seven, forty, "fedcba9", "ABCDEF1"]);
    });

    it("passes kept commits and words that are not commits", () => {
      const text = withLogs(["abc1234 and deadbee"], ["cafe123"]);
      expect(ask(text, { abc1234: "kept", deadbee: "not-a-commit", cafe123: "kept" }).problems).toEqual([]);
    });
  });

  it("the section checks follow the filled sections", () => {
    expect(phase("ticket").done!(context(fixture("approved")))).toEqual([]);
    expect(phase("review").done!(context(fixture("approved")))).not.toEqual([]);
  });
});
