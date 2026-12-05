import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { measure } from "../src/commands/measure.js";
import { next } from "../src/commands/next.js";
import { planSection } from "../src/commands/plan-section.js";
import { planStatus } from "../src/commands/plan-status.js";
import { reportSubmit } from "../src/commands/report-submit.js";
import { unitOrder } from "../src/commands/unit-order.js";
import { runFolder } from "../src/run-state.js";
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
  return dir;
}

/** Leaves a marker whose file differs, and returns the warning that every command prints for it. */
function leaveMarker(dir: string, prefix: string): string {
  const marker = join(runFolder(dir, PLAN), "someone-pending");
  mkdirSync(marker, { recursive: true });
  writeFileSync(join(marker, "marker.json"), JSON.stringify({ fingerprints: { "left.txt": "0".repeat(64) } }));
  return `${prefix}Warning: An earlier temporary patch did not finish, and these files differ from their state before the patch:\n  left.txt\nIts patch may still be on disk. Remove it with \`git apply -R --recount ${marker}/break.patch\` from the root of the repository, or copy the files back from ${marker}/files. When the files are right, you may delete the folder ${marker} yourself.\n`;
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
      next(["--plan", PLAN], io, { cwd: dir, packageRoot, now: () => new Date("2026-11-19T09:00:00.000Z") }),
    );
  });

  it("cstack measure prints the warning and goes on", async () => {
    await checkWarning("cstack measure: ", async (dir, io) => {
      const home = mkdtempSync(join(tmpdir(), "cstack-home-"));
      made.push(home);
      mkdirSync(join(home, ".claude", "projects"), { recursive: true });
      const code = await measure([join(dir, PLAN), "--home", home], io);
      return code;
    });
  });

  it("cstack plan status prints the warning and goes on", async () => {
    await checkWarning("cstack plan status: ", (dir, io) => planStatus(["--plan", PLAN], io, { cwd: dir }));
  });

  it("cstack plan section prints the warning and goes on", async () => {
    await checkWarning("cstack plan section: ", (dir, io) => planSection(["--plan", PLAN, "Scope"], io, { cwd: dir }));
  });

  it("cstack unit order prints the warning and goes on", async () => {
    await checkWarning("cstack unit order: ", (dir, io) => unitOrder(["--plan", PLAN], io, dir));
  });

  it("cstack report submit prints the warning and goes on", async () => {
    await checkWarning("cstack report submit: ", (dir, io) =>
      reportSubmit(["published", "--plan", PLAN], io, { cwd: dir, readInput: () => Buffer.from("not a real report\n") }),
    );
  });

  it("cstack plan section and unit order still work for a plan file name that has no run folder", async () => {
    const dir = repo();
    commitPlan(dir, approved, "docs/plans/_draft.md");
    for (const command of [
      (io: ReturnType<typeof collect>["io"]) => planSection(["--plan", "docs/plans/_draft.md", "Ticket"], io, { cwd: dir }),
      (io: ReturnType<typeof collect>["io"]) => unitOrder(["--plan", "docs/plans/_draft.md"], io, dir),
    ]) {
      const { out, io } = collect();
      const code = await command(io);
      expect(out.stderr).toBe("");
      expect(code).toBe(0);
      expect(out.stdout).not.toBe("");
      expect(out.stderr).toBe("");
    }
  });
});
