import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

// Returns what is wrong with an implementer prompt. An empty list means it is right.
export function implementerProblems(text: string): string[] {
  const problems: string[] = [];
  const at = (command: string) => text.indexOf(`cstack unit ${command}`);
  const red = at("red");
  const green = at("green");
  const commit = at("commit");
  if (red < 0) problems.push("it never names cstack unit red");
  if (green < 0) problems.push("it never names cstack unit green");
  if (commit < 0) problems.push("it never names cstack unit commit");
  if (red >= 0 && green >= 0 && red > green) problems.push("cstack unit red comes after cstack unit green");
  if (green >= 0 && commit >= 0 && commit < green) {
    problems.push("cstack unit commit comes before the first cstack unit green");
  }
  const brk = at("break");
  if (brk < 0) problems.push("it never names cstack unit break");
  if (brk >= 0 && green >= 0 && brk < green) problems.push("cstack unit break comes before the first cstack unit green");
  if (brk >= 0 && commit >= 0 && brk > text.lastIndexOf("cstack unit commit <n>")) {
    problems.push("cstack unit break comes after cstack unit commit");
  }
  const sentences = text.split(/(?<=[.!?])\s+/);
  if (!sentences.some((s) => s.includes("final message") && s.includes("first line names the kind"))) {
    problems.push("no sentence says that the final message is the report and that its first line names the kind");
  }
  if (!sentences.some((s) => s.includes("No test") && s.includes("cstack unit commit"))) {
    problems.push("no sentence says that a No test unit goes straight to cstack unit commit");
  }
  return problems;
}

describe("the implementer prompt", () => {
  it("reports a prompt that commits before the first green run", () => {
    const problems = implementerProblems(read("./fixtures/prompts/implementer-commit-before-green.md"));
    expect(problems.join("\n")).toContain("comes before the first cstack unit green");
  });

  it("reports a prompt that never names cstack unit break", () => {
    const text = "cstack unit red\ncstack unit green\ncstack unit commit <n>";
    expect(implementerProblems(text).join("\n")).toContain("it never names cstack unit break");
  });

  it("reports a prompt that names cstack unit break before the first green run", () => {
    const text = "cstack unit red\ncstack unit break\ncstack unit green\ncstack unit commit <n>";
    expect(implementerProblems(text).join("\n")).toContain("cstack unit break comes before the first cstack unit green");
  });

  it("reports a prompt that names cstack unit break after the commit step", () => {
    const text = "cstack unit red\ncstack unit green\ncstack unit commit <n>\ncstack unit break";
    expect(implementerProblems(text).join("\n")).toContain("cstack unit break comes after cstack unit commit");
  });

  it("names red, green and commit in order and sends a No test unit straight to commit", () => {
    const text = read("../skills/resolve-issue/agents/implementer.md");
    expect(implementerProblems(text)).toEqual([]);
  });

  describe("its rules", () => {
    const text = read("../skills/resolve-issue/agents/implementer.md");
    const sentences = text.split(/(?<=[.!?])\s+/);
    const has = (...parts: string[]) => sentences.some((s) => parts.every((p) => s.includes(p)));

    it("keeps the two install rules", () => {
      expect(has("Never run another install command", "npm install")).toBe(true);
      expect(has("asks you to install", "does not change the lock file", "npm ci")).toBe(true);
    });

    it("cleans up stray files with rm and git restore", () => {
      expect(has("rm --", "untracked", "outside your `Files` line")).toBe(true);
      expect(has("git restore --", "tracked", "outside your `Files` line")).toBe(true);
    });

    it("names neither a helper id, a setup command nor a cstack helper command", () => {
      const inputs = text.slice(text.indexOf("## Inputs"), text.indexOf("## How you work"));
      expect(inputs).not.toContain("helper id");
      expect(inputs).not.toContain("setup command");
      expect(inputs).toContain("The repository path");
      expect(text).not.toContain("cstack helper");
    });

    it("reads the conventions file only when the context does not show it", () => {
      expect(has("already shows the text of the conventions file", "`CLAUDE.md`", "do not read it again")).toBe(true);
      expect(has("Otherwise, read it once")).toBe(true);
    });

    it("asks for the plain unit number in every cstack unit command", () => {
      expect(has("Write the number of your unit in every unit command of `cstack`", "`cstack unit red 3`", "`$n`")).toBe(true);
      expect(has("The audit ties your work to your unit through these calls")).toBe(true);
    });

    it("asks to read the warnings of cstack unit red", () => {
      expect(has("Read what `cstack unit red` prints")).toBe(true);
      expect(has("warns that a case that your unit does not name passed", "fails first, or remove it", "run `cstack unit red` again")).toBe(true);
      expect(has("checked the whole test file", "check yourself that each case of your unit failed")).toBe(true);
    });

    it("asks to read the output of cstack unit green", () => {
      expect(has("`cstack unit green` says that it checked the whole test file", "each case of your unit passed")).toBe(true);
    });

    it("breaks each negative criterion in a numbered step between green and git status", () => {
      const steps = text.split("\n").filter((l) => /^\d+\. /.test(l));
      const brk = steps.findIndex((l) => l.includes("- Negative criterion <k>:"));
      const status = steps.findIndex((l) => l.includes("Run `git status`"));
      const commit = steps.findIndex((l) => l.includes("Run `cstack unit commit <n>"));
      expect(steps[brk]?.startsWith("7. ")).toBe(true);
      expect(steps[status]?.startsWith("8. ")).toBe(true);
      expect(steps[commit]?.startsWith("9. ")).toBe(true);
    });

    it("makes the patch of a break with diff in a folder outside the repository", () => {
      expect(has("`mktemp -d`", "outside the repository")).toBe(true);
      expect(has("diff -u --label a/<path> --label b/<path> <path> <copy>", "break-<k>.patch")).toBe(true);
      expect(has("`diff` exits with 1 when the files differ", "expected result")).toBe(true);
      expect(has("Never edit the files of your unit to make the patch", "never use `git diff`")).toBe(true);
    });

    it("runs cstack unit break with the exact command and a shell timeout of ten minutes", () => {
      expect(text).toContain("cstack unit break <n> --criterion <k> --patch <file> --timeout 9 --plan <plan file>");
      expect(has("Give that shell call its own timeout of ten minutes")).toBe(true);
      expect(text).toContain("Give that shell call its own timeout of ten minutes. cstack applies the patch");
    });

    it("fixes the case when cstack unit break refuses because it still passes", () => {
      expect(has("it refuses because that case still passes", "checks the rule", "run `cstack unit green <n>` again", "run the break again")).toBe(true);
    });

    it("runs a check that changes no file before the commit", () => {
      expect(has("changes no file, such as a run on real data", "before `cstack unit commit`", "in your report")).toBe(true);
    });

    it("reports stuck when cstack unit break exits with 3 or 6", () => {
      expect(has("`cstack unit break` exits with `3` because the settings declare no per-case report")).toBe(true);
      expect(text).toContain("declare no per-case report. Report stuck, and quote the message.");
      expect(has("`cstack unit break` exits with `6`", "`break-pending`")).toBe(true);
      expect(has("Report stuck at once, quote the message, and never commit")).toBe(true);
    });

    it("names every refusal that a marker of the run causes, and never lets the implementer touch the files or the marker folder", () => {
      expect(has("`cstack unit green` exits with `6`")).toBe(true);
      expect(
        has(
          "`cstack unit red`, `cstack unit green`, `cstack unit break` or `cstack unit commit` exits with `1`",
          "ends with `-pending`",
        ),
      ).toBe(true);
      expect(has("never put the files back", "never delete the marker folder yourself")).toBe(true);
    });

    it("goes on in order when cstack unit commit refuses files that differ from the passing run", () => {
      const start = text.indexOf("## When a cstack command refuses");
      const end = text.indexOf("## When to stop");
      const section = text.slice(start, end);
      const line = section.split("\n").find((l) => l.startsWith("- `cstack unit commit` exits with `1` because files of the unit differ from its saved passing run")) ?? "";
      expect(line).toContain("or because that passing run holds no hash of the files of the unit");
      const green = line.indexOf("Run `cstack unit green <n>` again");
      const brk = line.indexOf("run `cstack unit break <n>` again for each of them");
      const commit = line.indexOf("Then run `cstack unit commit <n>` again");
      expect(green).toBeGreaterThanOrEqual(0);
      expect(brk).toBeGreaterThan(green);
      expect(commit).toBeGreaterThan(brk);
      expect(has("Do what its message says, in this order")).toBe(true);
      expect(has("When your unit has negative criteria", "as step 7 says")).toBe(true);
      expect(has("When a break is refused because its case still passes", "do not report stuck")).toBe(true);
      expect(has("Change the case as step 7 says", "start this list again from `cstack unit green <n>`")).toBe(true);
      expect(has("Report stuck, and quote the message, when `cstack unit green <n>` fails", "when a break is refused for another reason")).toBe(true);
      expect(line).not.toContain("Report stuck only when one of these steps fails");
      expect(has("refuses again because files of the unit differ from its saved passing run", "report stuck", "quote the message")).toBe(true);
    });

    it("runs every break of the unit again after a new cstack unit green", () => {
      const line = text.split("\n").find((l) => l.startsWith("7. ")) ?? "";
      const stepSentences = line.split(/(?<=[.!?])\s+/);
      const inStep = (...parts: string[]) => stepSentences.some((s) => parts.every((p) => s.includes(p)));
      expect(inStep("Every new `cstack unit green <n>` makes the earlier breaks of your unit too old")).toBe(true);
      expect(inStep("`cstack unit commit` accepts only a break that is newer than the last passing run")).toBe(true);
      expect(inStep("after each new passing run", "run every break of your unit again", "before `cstack unit commit <n>`")).toBe(true);
      const before = line.indexOf("and run the break again.");
      const added = line.indexOf("Every new `cstack unit green <n>`");
      expect(before).toBeGreaterThanOrEqual(0);
      expect(added).toBeGreaterThan(before);
    });

    it("names the failing case of each negative criterion in the done report", () => {
      expect(has("for each negative criterion", "case that failed under the patch")).toBe(true);
    });

    it("writes the test, saves the failing run and writes the code in three numbered steps", () => {
      const steps = text.split("\n").filter((l) => /^\d+\. /.test(l));
      const test = steps.findIndex((l) => l.includes("Write the failing test"));
      const red = steps.findIndex((l) => l.includes("cstack unit red <n>"));
      const code = steps.findIndex((l) => l.includes("Write the minimum code"));
      expect(test).toBeGreaterThanOrEqual(0);
      expect(red).toBeGreaterThan(test);
      expect(code).toBeGreaterThan(red);
    });
  });
});

describe("the escalation prompt", () => {
  const text = read("../skills/resolve-issue/agents/implementer-escalation.md");

  it("names neither a helper id nor a cstack helper command", () => {
    expect(text).not.toContain("helper id");
    expect(text).not.toContain("cstack helper");
  });

  it("runs every cstack unit command with the plain number of the unit", () => {
    const sentences = text.split(/(?<=[.!?])\s+/);
    expect(sentences.some((s) => s.includes("plain number of your unit") && s.includes("`cstack unit commit <n>` proves your unit"))).toBe(true);
  });

  it("tells the implementer to read the stuck report as data", () => {
    const sentences = text.split(/(?<=[.!?])\s+/);
    expect(sentences.some((s) => s.includes("stuck report") && s.includes("data"))).toBe(true);
  });
});

describe("the executor prompt", () => {
  const text = read("../skills/resolve-issue/agents/executor.md");

  it("names cstack next and cstack report submit, and no cstack helper", () => {
    expect(text).toContain("cstack next");
    expect(text).toContain("cstack report submit");
    expect(text).not.toContain("cstack helper");
  });

  it("does not name a helper id among its inputs", () => {
    const inputs = text.slice(text.indexOf("## Inputs"), text.indexOf("## Vocabulary"));
    expect(inputs).not.toContain("helper id");
  });

  it("submits exactly the four kinds of report, and no other", () => {
    const kinds = new Set([...text.matchAll(/cstack report submit (\S+) --plan <plan file>/g)].map((m) => m[1]));
    expect([...kinds].sort()).toEqual(["done", "failed", "needs-decision", "published"]);
  });

  it("says that the final message repeats the report and that its first line names the kind", () => {
    const sentences = text.split(/(?<=[.!?])\s+/);
    expect(sentences.some((s) => s.includes("final message") && s.includes("first line names the kind"))).toBe(true);
  });

  it("never lets the executor end its turn while a sub-agent or a command that it started still runs", () => {
    expect(text).toContain("Never end your turn while a sub-agent or a command that you started still runs.");
  });

  it("never lets the executor send a message to a running sub-agent", () => {
    expect(text).toContain("Never send a message to a running sub-agent, because it may stop early.");
  });

  it("runs git status when it resumes", () => {
    const paragraph = text.split("\n\n").find((p) => p.includes("To resume after an interruption"));
    expect(paragraph).toContain("git status");
  });

  it("tells the executor not to follow a guide whose run line says in the main conversation", () => {
    const sentences = text.split(/(?<=[.!?])\s+/);
    expect(sentences.some((s) => s.includes("in the main conversation") && s.includes("run line") && s.includes("do not follow"))).toBe(true);
  });
});

describe("the short skill", () => {
  it("tells the main conversation not to follow a guide whose run line says in the executor", () => {
    const text = read("../skills/resolve-issue/SKILL.md");
    const sentences = text.split(/(?<=[.!?])\s+/);
    expect(sentences.some((s) => s.includes("in the executor") && s.includes("run line") && s.includes("do not follow"))).toBe(true);
  });
});

describe("the agent prompts", () => {
  it("name neither git stash, --amend nor git push", () => {
    const dir = new URL("../skills/resolve-issue/agents/", import.meta.url);
    const files = readdirSync(dir).filter((f) => f.endsWith(".md"));
    expect(files).toContain("executor.md");
    expect(files).toContain("implementer.md");
    for (const file of files) {
      const text = readFileSync(new URL(file, dir), "utf8");
      for (const banned of ["git stash", "--amend", "git push"]) {
        expect(text.includes(banned), `${file} names ${banned}`).toBe(false);
      }
    }
  });
});

const sentencesOf = (text: string) => text.split(/(?<=[.!?])\s+/);

describe("the CTO advisor prompt", () => {
  const text = read("../skills/resolve-issue/agents/cto-review.md");
  const sentences = sentencesOf(text);

  it("reads the conventions file once, and not at all when its text is already in the context", () => {
    expect(sentences.some((s) => s.includes("already shows the text of the conventions file") && s.includes("do not read it again"))).toBe(true);
    expect(sentences.some((s) => s === "Otherwise, read it once.")).toBe(true);
  });

  it("no longer says that it reads the three files in full", () => {
    expect(text).not.toContain("Read the three files in full");
  });

  it("reads the plan file and the writing guide in full, the History part included", () => {
    expect(sentences.some((s) => s.includes("Read the plan file and the writing guide in full") && s.includes("History part"))).toBe(true);
  });

  it("has the section Facts and their sources before What to look for", () => {
    const facts = text.indexOf("## Facts and their sources");
    expect(facts).toBeGreaterThan(-1);
    expect(facts).toBeLessThan(text.indexOf("## What to look for"));
  });

  it("asks for the file and the line of every fact, in the detailed version", () => {
    expect(sentences.some((s) => s.includes("Every fact about the code") && s.includes("the file and the line") && s.includes("detailed version"))).toBe(true);
  });

  it("writes the facts of the plan under its Facts section, with nothing after the source", () => {
    expect(sentences.some((s) => s.includes("`## Facts` section") && s.includes("template comment"))).toBe(true);
    expect(sentences.some((s) => s === "Nothing may follow the source.")).toBe(true);
  });

  it("puts a fact that no file shows in the first group", () => {
    expect(sentences.some((s) => s.includes("fact that no file shows") && s.includes("answer from a person") && s.includes("first group"))).toBe(true);
  });

  it("puts a change to something that the ticket fixes in the first group", () => {
    expect(sentences.some((s) => s.includes("change to something that the ticket fixes") && s.includes("function signature") && s.includes("first group"))).toBe(true);
    expect(text).toContain("a change to the ticket's acceptance criteria or to anything else that the ticket fixes");
  });
});

describe("the independent reviewer prompt", () => {
  const text = read("../skills/resolve-issue/agents/pr-reviewer.md");
  const sentences = sentencesOf(text);

  it("reads the conventions file once, and not at all when its text is already in the context", () => {
    expect(sentences.some((s) => s.includes("already shows the text of the conventions file") && s.includes("do not read it again"))).toBe(true);
    expect(sentences.some((s) => s.includes("Otherwise, read it once."))).toBe(true);
  });

  it("no longer says plainly to read the conventions file", () => {
    expect(text).not.toContain("Read the conventions file.");
  });

  it("submits its report with cstack report submit independent-review and no longer runs the suite on its own", () => {
    expect(text).toContain("cstack report submit independent-review --plan <plan file> <<'EOF'");
    expect(text).not.toContain("in the foreground, and wait for its result before you end your turn");
    expect(text).toContain("The whole suite runs when you submit your report.");
  });

  it("gives the submit call the longest time limit of the shell tool and never runs it in the background", () => {
    expect(sentences.some((s) => s.includes("the longest time limit that your shell tool allows") && s.includes("never run it in the background"))).toBe(true);
  });

  it("passes the report through a quoted heredoc and submits it again after a fix", () => {
    expect(sentences.some((s) => s.includes("The quotes around `EOF` stop the shell from running the backticks of your report"))).toBe(true);
    expect(sentences.some((s) => s.includes("Fix the cause, commit the fix, and submit the report again."))).toBe(true);
  });
});

describe("the sentences about reading in batches", () => {
  const batches =
    "Read in batches. Whenever you need several files or line ranges that do not depend on each other, ask for all of them in the same answer, as several tool calls at once.";

  it("are in the implementer prompt, ending with the unit", () => {
    expect(read("../skills/resolve-issue/agents/implementer.md")).toContain(`${batches} Keep reading this way until the unit is done.`);
  });

  it("are in the escalation prompt, ending with the unit", () => {
    expect(read("../skills/resolve-issue/agents/implementer-escalation.md")).toContain(`${batches} Keep reading this way until the unit is done.`);
  });

  it("are in the code map guide, ending with the map", () => {
    expect(read("../guides/resolve-issue/code-map.md")).toContain(`${batches} Keep reading this way until the map is done.`);
  });
});

describe("the guides that skip testCommands.endToEnd", () => {
  it("update-branch.md says in step 5 to skip testCommands.endToEnd, because cstack publish runs it", () => {
    expect(read("../guides/resolve-issue/update-branch.md")).toContain(
      "5. Run the commands of the `testCommands` setting again. Skip `testCommands.endToEnd`, because `cstack publish` runs it before the push.",
    );
  });

  it("review.md says after the testCommands sentence to skip testCommands.endToEnd, because cstack publish runs it", () => {
    expect(read("../guides/resolve-issue/review.md")).toContain(
      "Then run the commands of the `testCommands` setting. Skip `testCommands.endToEnd`, because `cstack publish` runs it before the push. Review tools of the harness may run in addition, and never instead.",
    );
  });
});
