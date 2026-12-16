// WHY: ADR-ART-B (docs/decisions/ADR-ART-B-what-the-run-state-holds.md). The run state holds the phase times and the stops of a run, so this command reads them and never a plan file.
import { realpathSync } from "node:fs";
import { homedir } from "node:os";
import { parseArgs } from "node:util";
import type { Io } from "../io.js";
import { runMoments, worktreeFolders, type MissingMinutes } from "../measure/moments.js";
import { measureSessions, type Totals } from "../measure/sessions.js";
import { locateRun, repositoryRoot, RunLocationError, type LocatedRun } from "../run-locate.js";
import { runName, RunStateError } from "../run-state.js";
import { reviewMarkers } from "../temporary-patch.js";

export const MEASURE_USAGE = "Usage: cstack measure --run <name> [--home <folder>]";

const OLD_RUNS = "A run of cstack 0.7.0 or older is measured with cstack 0.7.0.";
const MISSING_MINUTES: Record<MissingMinutes, string> = {
  "check never ended": "the check phase of the run never ended, so the minutes are missing.",
  "deliver never ended": "the run never reached the end of the deliver phase, so the minutes are missing.",
  "deliver before check": "the deliver phase ended before the check phase, so the minutes are missing.",
};

function totalLines(suffix: string, t: Totals): string[] {
  return [
    `input tokens${suffix}: ${t.input}`,
    `cache creation input tokens${suffix}: ${t.cacheCreation}`,
    `cache read input tokens${suffix}: ${t.cacheRead}`,
    `output tokens${suffix}: ${t.output}`,
  ];
}

export async function measure(args: string[], io: Io, cwd: string = process.cwd()): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      options: { run: { type: "string" }, home: { type: "string" } },
      strict: true,
      allowPositionals: true,
    });
  } catch {
    io.stderr(`cstack measure: the command line is wrong.\n${MEASURE_USAGE}\n`);
    return 2;
  }
  if (parsed.positionals.length > 0) {
    io.stderr(`cstack measure: the command line is wrong.\n${MEASURE_USAGE}\n`);
    return 2;
  }
  if (parsed.values.run === undefined) {
    io.stderr(`cstack measure: give the run with --run <name>.\n${MEASURE_USAGE}\n`);
    return 2;
  }
  // Each failure to find or read the run is one fixed sentence, so no run name and no path can leave through it.
  let located: LocatedRun;
  try {
    repositoryRoot(cwd);
  } catch (error) {
    if (!(error instanceof RunLocationError)) throw error;
    io.stderr("cstack measure: this folder is not inside a git repository.\n");
    return 1;
  }
  const noRun = `cstack measure: the run does not exist in this repository. ${OLD_RUNS}\n`;
  try {
    runName(parsed.values.run);
  } catch (error) {
    if (!(error instanceof RunStateError)) throw error;
    io.stderr(noRun);
    return 1;
  }
  try {
    located = locateRun(cwd, parsed.values.run);
  } catch (error) {
    if (error instanceof RunLocationError) {
      io.stderr(noRun);
      return 1;
    }
    if (error instanceof RunStateError) {
      io.stderr(`cstack measure: the run state cannot be read. ${OLD_RUNS}\n`);
      return 1;
    }
    throw error;
  }
  let markersLeft: boolean;
  try {
    markersLeft = reviewMarkers(located.root, located.folder, false).others.length > 0;
  } catch {
    markersLeft = true;
  }
  if (markersLeft) {
    io.stderr(
      "cstack measure: Warning: a temporary patch of this run did not finish, and its files may not be back. Run cstack marker fix with the same --run to put them back.\n",
    );
  }
  const moments = runMoments(located.state, new Date());
  let entries;
  try {
    entries = await worktreeFolders(located.root);
  } catch {
    io.stderr("cstack measure: git cannot list the worktrees of the repository.\n");
    return 1;
  }
  // The sessions of the worktree where the run worked count. Nothing records that worktree but the branch of the run state.
  let root = located.root;
  const branch = located.state.branch;
  const hasBranch = branch !== undefined && branch !== "";
  const worked = hasBranch ? entries.find((entry) => entry.branch === branch) : undefined;
  let fellBack = hasBranch && worked === undefined;
  if (worked !== undefined) {
    try {
      root = realpathSync(worked.path);
    } catch {
      // The worktree is gone, so the folder of the call stays.
      fellBack = true;
    }
  }
  if (fellBack) {
    io.stderr("cstack measure: Warning: the worktree on the branch of this run cannot be found, so the command counts the sessions of the folder where you called it.\n");
  }
  // The latest date that a Date holds starts a window that no session reaches, so a run with no phase time counts no session.
  const start = moments.start ?? new Date(8.64e15);
  const result = await measureSessions(parsed.values.home ?? homedir(), root, start, moments.end, entries.map((entry) => entry.path));
  const lines = [
    `main sessions: ${result.mainSessions}`,
    `helper transcripts: ${result.helperTranscripts}`,
    ...totalLines("", result.totals),
  ];
  const names = [...result.perModel.keys()];
  const models = [...names.filter((name) => name !== "other model").sort(), ...names.filter((name) => name === "other model")];
  for (const model of models) lines.push(...totalLines(` ${model}`, result.perModel.get(model) as Totals));
  if (typeof moments.minutes === "number") lines.push(`minutes from the end of the check to the delivery, without the waits: ${moments.minutes}`);
  lines.push(`stops: ${moments.stops}`);
  lines.push(`skipped lines: ${result.skippedLines}`, `unreadable files: ${result.unreadableFiles}`);
  io.stdout(`${lines.join("\n")}\n`);
  let code = 0;
  if (typeof moments.minutes === "string") {
    io.stderr(`cstack measure: ${MISSING_MINUTES[moments.minutes]}\n`);
    code = 1;
  }
  if (result.unreadableFiles > 0) {
    io.stderr("cstack measure: some files could not be read and were left out of the counts.\n");
    code = 1;
  }
  if (result.mainSessions === 0) {
    io.stderr("cstack measure: no main session of this run was found.\n");
    code = 1;
  }
  return code;
}
