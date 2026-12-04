import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const guide = (name: string) =>
  readFileSync(new URL(`../../guides/resolve-issue/${name}.md`, import.meta.url), "utf8");

describe("decision record duties", () => {
  it("names the record file or its short name in the duty line of the plan guide", () => {
    const text = guide("plan");
    const start = text.indexOf("- **Documentation.**");
    expect(start).toBeGreaterThanOrEqual(0);
    const rest = text.slice(start);
    const next = rest.slice(2).search(/\n- \*\*/);
    const bullet = next < 0 ? rest : rest.slice(0, next + 2);
    expect(bullet).toContain(
      "When a duty is a decision record, its line names the `.md` file of the record in backticks when the record lives in the repository.",
    );
    expect(bullet).toContain(
      "When the record lives in another tool, the line names its short name before the colon, such as `ADR-157`.",
    );
    expect(bullet).toContain("The audit needs one of them to check the record and its `WHY:` comment.");
  });

  it("adds the duty line of a record that the briefing writes", () => {
    const text = guide("briefing");
    const start = text.indexOf("\n## A trade-off that needs a record\n");
    expect(start).toBeGreaterThanOrEqual(0);
    const rest = text.slice(start + 1);
    const next = rest.slice(3).search(/\n## /);
    const body = next < 0 ? rest : rest.slice(0, next + 3);
    expect(body).toContain(
      "Also add its line to `## Documentation duties`, as the `plan` guide says, so that the audit checks that record too.",
    );
  });
});
