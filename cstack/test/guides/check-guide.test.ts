// WHY: the check phase ends on a verdict of the CTO advisor. cstack lets any answered stop
// `advisor-failed` close the phase, because it cannot read the text of an answer. So the guide
// must tell the lead session to run the advisor again when the maintainer asks for it.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const check = readFileSync(new URL("../../guides/resolve-issue/check.md", import.meta.url), "utf8");

function section(text: string, heading: string): string {
  const start = text.indexOf(`\n## ${heading}\n`);
  expect(start, `no section "${heading}"`).toBeGreaterThanOrEqual(0);
  const rest = text.slice(start + 1);
  const next = rest.slice(3).search(/\n## /);
  return next < 0 ? rest : rest.slice(0, next + 3);
}

describe("check.md", () => {
  it("launches the advisor again before it closes the phase when the answer to advisor-failed asks for it", () => {
    const s = section(check, "When the advisor fails");
    expect(s).toContain("`cstack report submit question --topic advisor-failed --run <run name>`");
    expect(s).toContain(
      "When the user asks to run the advisor again, launch it again before you close the phase.",
    );
    expect(s).toContain("`cstack` cannot read the text of an answer, so it lets any answered stop `advisor-failed` close the phase.");
  });

  it("launches the advisor at the moment before-code and never records a verdict itself", () => {
    const s = section(check, "Launch the CTO advisor");
    expect(s).toContain("`resolve-issue:cto-review`, with the moment `before-code`");
    expect(s).toContain("You never record a verdict yourself");
  });

  it("closes a go with the branch of the run and cstack next --done check", () => {
    const s = section(check, "Verdict `go`");
    expect(s).toContain("create the branch of the run");
    expect(s).toContain("`cstack next --done check --run <run name>`");
    expect(s).toContain("Add `--target <branch>` only when");
  });

  it("handles a stop through the page, the HTML file and the answer record", () => {
    const s = section(check, "Verdict `stop`");
    for (const t of ["`cstack page save <file> --run <run name>`", "`cstack page html --run <run name>`"]) expect(s).toContain(t);
  });

  it("opens a blocked stop at the third send-back", () => {
    expect(section(check, "Verdict `send-back`")).toContain("`cstack report submit question --topic blocked --run <run name>`");
  });

  it("names no plan file, executor or implementer", () => {
    for (const old of ["plan file", "docs/plans", "executor", "implementer"]) expect(check).not.toContain(old);
  });
});
