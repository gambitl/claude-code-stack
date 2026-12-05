import { homedir } from "node:os";
import { parseArgs } from "node:util";
import type { Io } from "../io.js";
import { MomentsError, readMoments, worktreeFolders } from "../measure/moments.js";
import { measureSessions, type Totals } from "../measure/sessions.js";
import { RunStateError, runFolder } from "../run-state.js";
import { warnForMarkers } from "../temporary-patch.js";

export const MEASURE_USAGE = "Usage: cstack measure <plan file> [--home <folder>]";

function totalLines(suffix: string, t: Totals): string[] {
  return [
    `input tokens${suffix}: ${t.input}`,
    `cache creation input tokens${suffix}: ${t.cacheCreation}`,
    `cache read input tokens${suffix}: ${t.cacheRead}`,
    `output tokens${suffix}: ${t.output}`,
  ];
}

export async function measure(args: string[], io: Io): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      options: { home: { type: "string" } },
      strict: true,
      allowPositionals: true,
    });
  } catch {
    io.stderr(`cstack measure: the command line is wrong.\n${MEASURE_USAGE}\n`);
    return 2;
  }
  const [plan, ...extra] = parsed.positionals;
  if (plan === undefined || extra.length > 0) {
    io.stderr(`cstack measure: give exactly one plan file.\n${MEASURE_USAGE}\n`);
    return 2;
  }
  let moments;
  try {
    moments = await readMoments(plan);
  } catch (error) {
    if (!(error instanceof MomentsError)) throw error;
    io.stderr(`cstack measure: ${error.message}\n`);
    return 1;
  }
  try {
    warnForMarkers(io, "cstack measure: ", moments.root, runFolder(moments.root, plan));
  } catch (error) {
    // WHY: measure accepts any plan file name, and a name that has no run folder has no marker to warn about.
    if (!(error instanceof RunStateError)) throw error;
  }
  let folders;
  try {
    folders = await worktreeFolders(moments.root, moments.worktrees);
  } catch {
    io.stderr("cstack measure: git cannot list the worktrees of the repository.\n");
    return 1;
  }
  const end = moments.ready ?? new Date();
  const result = await measureSessions(parsed.values.home ?? homedir(), moments.root, moments.approval, end, folders.listed, folders.planned);
  const lines = [
    `main sessions: ${result.mainSessions}`,
    `helper transcripts: ${result.helperTranscripts}`,
    ...totalLines("", result.totals),
  ];
  const names = [...result.perModel.keys()];
  const models = [...names.filter((name) => name !== "other model").sort(), ...names.filter((name) => name === "other model")];
  for (const model of models) lines.push(...totalLines(` ${model}`, result.perModel.get(model) as Totals));
  const wait = moments.ready ? moments.ready.getTime() - moments.approval.getTime() : undefined;
  if (wait !== undefined && (moments.source === "header" || wait >= 60000)) {
    lines.push(`minutes from approval to ready for review: ${Math.round(wait / 60000)}`);
  }
  lines.push(`skipped lines: ${result.skippedLines}`, `unreadable files: ${result.unreadableFiles}`);
  io.stdout(`${lines.join("\n")}\n`);
  let code = 0;
  if (wait === undefined) {
    io.stderr("cstack measure: the plan file never reached ready for review, so the ready moment is missing.\n");
    code = 1;
  } else if (moments.source === "history" && wait < 60000) {
    io.stderr("cstack measure: the ready moment is less than a minute after the approval, so the history looks rewritten.\n");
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
