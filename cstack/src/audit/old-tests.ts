import { readFileSync } from "node:fs";
import { join } from "node:path";
import { caseName } from "../unit-test-command.js";
import type { PublishRecord } from "../run-state.js";

// WHY: ADR-PVL-C. These lines carry no verdict, so they never change the exit code of cstack audit.
export function oldTestLines(runDir: string, publishOver: boolean): string[] {
  let record: PublishRecord | undefined;
  try {
    record = JSON.parse(readFileSync(join(runDir, "publish.json"), "utf8")) as PublishRecord;
  } catch {
    record = undefined;
  }
  const check = record?.oldTests;
  if (check === undefined || check === null || typeof check !== "object") {
    return publishOver ? ["publish: old tests: publish.json holds no result of the check"] : [];
  }
  const commit = String(check.commit).slice(0, 7);
  const runs = Array.isArray(check.runs) ? check.runs : [];
  const declared = Array.isArray(check.declared) ? check.declared : [];
  if (check.result === "nothing to check") return [`publish: old tests: nothing to check on commit ${commit}`];
  const unstable = runs.reduce((sum, run) => sum + (Array.isArray(run.unstable) ? run.unstable.length : 0), 0);
  const because = check.result === "stopped" && check.reason ? `, because ${check.reason}` : "";
  return [
    `publish: old tests: ${check.result} on commit ${commit}, ${runs.length} file run(s), ${declared.length} declared case(s), ${unstable} unstable case(s)${because}`,
    ...runs.map((run) => {
      const snapshot = typeof run.snapshot === "string" ? ` with its snapshot ${caseName(run.snapshot)}` : "";
      return `publish: old test ${caseName(run.file)}${snapshot} in ${run.version}: ${run.cases} case(s)${run.rerun ? ", run twice" : ""}`;
    }),
  ];
}
