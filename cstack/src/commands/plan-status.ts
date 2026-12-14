import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import type { Io } from "../io.js";
import { failWith } from "./errors.js";
import { listUnitCommits } from "../plan/commits.js";
import { locatePlan } from "../plan/locate.js";
import { readPlan } from "../plan/read.js";
import { runFolder } from "../run-state.js";
import { warnForMarkers } from "../temporary-patch.js";

export const PLAN_STATUS_USAGE = "Usage: cstack plan status [--plan <file>] [--json]";

interface Problem {
  kind: "unknown-unit" | "invalid-trailer";
  message: string;
  commit?: string;
  units?: number[];
  value?: string;
}

const short = (hash: string) => hash.slice(0, 7);

export function planStatus(args: string[], io: Io, env: { cwd: string }): number {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      options: { plan: { type: "string" }, json: { type: "boolean" } },
      strict: true,
      allowPositionals: false,
    });
  } catch {
    io.stderr(`cstack plan status: the command line is wrong.\n${PLAN_STATUS_USAGE}\n`);
    return 2;
  }
  try {
    const located = locatePlan(env.cwd, parsed.values.plan);
    const plan = readPlan(readFileSync(located.path, "utf8"));
    warnForMarkers(io, "cstack plan status: ", located.root, runFolder(located.root, located.relative));
    const found = listUnitCommits(located.root, plan.header["Target branch"]);

    const commitUnits = new Map<string, number[]>();
    for (const [unit, hashes] of Object.entries(found.units)) {
      for (const hash of hashes) commitUnits.set(hash, [...(commitUnits.get(hash) ?? []), Number(unit)]);
    }

    const units = plan.units.map((unit) => ({
      number: unit.number,
      name: unit.name,
      done: (found.units[unit.number] ?? []).length > 0,
      commits: found.units[unit.number] ?? [],
      blocked: unit.blocked ?? null,
    }));

    const problems: Problem[] = [];
    for (const [hash, numbers] of commitUnits) {
      for (const n of numbers.filter((n) => !plan.units.some((u) => u.number === n))) {
        problems.push({
          kind: "unknown-unit",
          message: `Commit ${short(hash)} names unit ${n}, and the plan has no such unit.`,
          commit: hash,
          units: [n],
        });
      }
    }
    for (const value of found.invalid) {
      problems.push({
        kind: "invalid-trailer",
        message: `A commit has "Cstack-Unit: ${value}", and the value is not a unit number.`,
        value,
      });
    }

    if (parsed.values.json) {
      io.stdout(`${JSON.stringify({ units, problems }, null, 2)}\n`);
    } else {
      for (const unit of units) {
        const parts = [unit.done ? `done (${unit.commits.map(short).join(", ")})` : "not done"];
        if (unit.blocked !== null) parts.push(`blocked: ${unit.blocked}`);
        io.stdout(`Unit ${unit.number}: ${unit.name}: ${parts.join(", ")}\n`);
      }
      for (const problem of problems) io.stderr(`${problem.message}\n`);
    }
    return problems.length > 0 ? 1 : 0;
  } catch (error) {
    return failWith(error, io, "cstack plan status: ");
  }
}
