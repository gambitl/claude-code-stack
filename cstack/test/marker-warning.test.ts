import { mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { next } from "../src/commands/next.js";
import { reportSubmit } from "../src/commands/report-submit.js";
import { readPlan } from "../src/plan/read.js";
import { createRun, runFolder } from "../src/run-state.js";
import { collect, commitPlan, makeRepo } from "./helpers/plan-repo.js";

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const approved = readFileSync(new URL("./fixtures/plans/approved.md", import.meta.url), "utf8");
const packageRoot = join(import.meta.dirname, "fixtures/next");
const PLAN = "docs/plans/x.md";

function repo(): string {
  const dir = realpathSync(makeRepo());
  made.push(dir);
  commitPlan(dir, approved, PLAN);
  createRun(dir, "1", "#1", PLAN, readPlan(approved));
  return dir;
}

/** Leaves a marker whose file differs, and returns the warning that every command prints for it. */
function leaveMarker(dir: string, prefix: string): string {
  const marker = join(runFolder(dir, "1"), "someone-pending");
  mkdirSync(marker, { recursive: true });
  writeFileSync(join(marker, "marker.json"), JSON.stringify({ fingerprints: { "left.txt": "0".repeat(64) } }));
  return `${prefix}Warning: An earlier temporary patch did not finish, and these files differ from their state before the patch:\n  left.txt\nIts patch may still be on disk. Run \`cstack marker fix\`, which puts the files back and removes the marker ${marker}.\n`;
}

type Result = { code: number; stdout: string; stderr: string };

/** Runs the command in a repository without a marker and in one with a marker, and checks the warning. */
async function checkWarning(prefix: string, command: (dir: string, io: ReturnType<typeof collect>["io"]) => Promise<number> | number) {
  const results: Result[] = [];
  const warning = [];
  for (const withMarker of [false, true]) {
    const dir = repo();
    if (withMarker) warning.push(leaveMarker(dir, prefix));
    const { out, io } = collect();
    const code = await command(dir, io);
    results.push({ code, ...out });
  }
  const [without, with_] = results as [Result, Result];
  expect(without.stdout + without.stderr).not.toBe("");
  expect(without.stderr).not.toContain("Warning");
  expect(with_.stderr).toBe(`${warning[0]}${without.stderr}`);
  expect(with_.stdout).toBe(without.stdout);
  expect(with_.code).toBe(without.code);
}

describe("the marker warning", () => {
  it("cstack next prints the warning and goes on", async () => {
    await checkWarning("cstack next: ", (dir, io) =>
      next(["--done", "ticket", "--run", "#1", "--plan", PLAN], io, { cwd: dir, packageRoot, now: () => new Date("2026-11-19T09:00:00.000Z") }),
    );
  });

  it("cstack report submit prints the warning and goes on", async () => {
    await checkWarning("cstack report submit: ", (dir, io) =>
      reportSubmit(["published", "--run", "1"], io, { cwd: dir, readInput: () => Buffer.from("not a real report\n") }),
    );
  });
});
