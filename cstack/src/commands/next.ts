import { readdirSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Io } from "../io.js";
import { isValidBranchName } from "../branches.js";
import { PHASES, type PhaseName } from "../phases.js";
import { clearCurrentRun, isDone, markDone, markStarted, missingToStart, nextPhase, phaseContext } from "../run-progress.js";
import { locateRun, repositoryRoot } from "../run-locate.js";
import { createRun, readCurrentRun, readState, recordBranches, runName, writeCurrentRun } from "../run-state.js";
import { traceExists } from "../hook/trace.js";
import { readSettings } from "../settings.js";
import { settingsBlock } from "../settings-block.js";
import { warnForRun } from "../temporary-patch.js";
import { failWith } from "./errors.js";
import { readGuide } from "./guide.js";

const USAGE = "Usage: cstack next [--done <phase>] [--phase <phase>] [--run <name>] [--target <branch>] [--new]\n";
const SKILL = "resolve-issue";

export interface NextOptions {
  cwd: string;
  packageRoot: string;
  now?: () => Date;
}

function usageError(io: Io, problem: string): number {
  io.stderr(`cstack: ${problem}\n${USAGE}`);
  return 2;
}

function runLine(run: string | undefined, name: PhaseName): string {
  const index = PHASES.findIndex((p) => p.name === name);
  const place = PHASES[index]?.runsIn;
  return `Run: ${run ?? "none yet"}. Phase ${index + 1} of ${PHASES.length}: ${name}, in the ${place}.\n`;
}

/** Prints the run line, the settings block and the guide, as three writes. */
function printGuide(io: Io, packageRoot: string, run: string | undefined, name: PhaseName, block: string): number {
  const guide = readGuide(packageRoot, SKILL, name);
  if (!guide.ok) {
    io.stderr(guide.message);
    return 1;
  }
  io.stdout(runLine(run, name));
  io.stdout(block);
  io.stdout(guide.text);
  return 0;
}

/** The notice that comes at the end of the run when ten or more retrospectives wait. */
function digestNotice(root: string): string {
  let count = 0;
  try {
    count = readdirSync(join(root, "docs", "retros"), { withFileTypes: true }).filter(
      (entry) => entry.isFile() && entry.name.endsWith(".md"),
    ).length;
  } catch {
    // A missing folder counts as zero.
  }
  if (count < 10) return "";
  return `\n## Digest due\n\n${count} retrospectives are waiting in docs/retros/. Run the digest-retros skill in a fresh session.\n`;
}

export function next(args: string[], io: Io, options: NextOptions): number {
  let values;
  try {
    values = parseArgs({
      args,
      options: {
        done: { type: "string" },
        phase: { type: "string" },
        new: { type: "boolean" },
        run: { type: "string" },
        target: { type: "string" },
      },
      strict: true,
      allowPositionals: false,
    }).values;
  } catch (error) {
    return usageError(io, error instanceof Error ? error.message : String(error));
  }
  if (values.done !== undefined && values.phase !== undefined) {
    return usageError(io, "--done and --phase cannot be used together");
  }
  if (values.new && Object.keys(values).length > 1) return usageError(io, "--new cannot be used with another flag");
  for (const name of [values.done, values.phase]) {
    if (name !== undefined && !PHASES.some((p) => p.name === name)) {
      return usageError(io, `unknown phase "${name}". The phases are: ${PHASES.map((p) => p.name).join(", ")}`);
    }
  }

  if (values.target !== undefined) {
    if (values.done !== "check") return usageError(io, "--target works only with --done check.");
    if (!isValidBranchName(options.cwd, values.target)) {
      return usageError(io, `The target branch \`${values.target}\` is not a valid branch name.`);
    }
  }

  const now = options.now ?? (() => new Date());
  try {
    // WHY: the settings are read before any state is written, so an invalid file stops every call at once (plan of ticket #23).
    const block = settingsBlock(readSettings(repositoryRoot(options.cwd)));
    if (values.new) {
      clearCurrentRun(options.cwd);
      return printGuide(io, options.packageRoot, undefined, "understand", block);
    }
    const wantsRun =
      values.run !== undefined ||
      values.phase !== undefined ||
      values.done !== undefined ||
      readCurrentRun(options.cwd) !== undefined;
    if (!wantsRun) return printGuide(io, options.packageRoot, undefined, "understand", block);

    const root = repositoryRoot(options.cwd);
    if (values.run !== undefined) createRun(root, runName(values.run), values.run);
    const located = locateRun(options.cwd, values.run);
    let state = located.state;
    if (values.run !== undefined) writeCurrentRun(located.root, located.run);
    warnForRun(io, "cstack next: ", located.root, located.run);
    if (isDone(state, "understand") && !traceExists(located.folder)) {
      io.stderr(
        "cstack next: the hook of the resolve-issue plugin has not run in this run yet, so the build will not start. Tell the user now, so that they can turn the hook on before the build starts.\n",
      );
    }
    const context = phaseContext(located.root, located.run, state, values.target);

    let closedNow = false;
    let after: PhaseName | undefined;
    if (values.done !== undefined) {
      const closed = values.done as PhaseName;
      const phase = PHASES.find((p) => p.name === closed);
      if (isDone(state, closed)) {
        io.stdout(`${closed} is already done.\n`);
      } else if (closed === "deliver") {
        io.stderr(
          "cstack: The deliver phase ends when `cstack publish` exits with 0. Run `cstack publish --run <run>`, and do not close the phase by hand.\n",
        );
        return 1;
      } else {
        const missing = [...missingToStart(closed, state, context), ...(phase?.done?.(context) ?? [])];
        if (missing.length > 0) {
          io.stderr(`cstack: the phase ${closed} cannot be closed.\n${missing.map((m) => `${m}\n`).join("")}`);
          return 1;
        }
        if (closed === "check") {
          // WHY: the check passed, so both branches are known and differ (scope point 8 of ticket #262).
          recordBranches(located.root, located.run, context.branch() as string, context.targetBranch() as string);
        }
        markDone(located.root, located.run, closed, now());
        state = readState(located.root, located.run) ?? state;
        closedNow = true;
      }
      after = closed;
    }

    const name = (values.phase as PhaseName | undefined) ?? nextPhase(state);
    if (name === undefined) {
      io.stdout(`Run: ${located.run}. The run is finished.\n`);
      io.stdout(digestNotice(located.root));
      clearCurrentRun(options.cwd);
      return 0;
    }
    const missing = missingToStart(name, state, phaseContext(located.root, located.run, state));
    if (missing.length > 0) {
      if (closedNow) io.stdout(`${after} is done.\n`);
      io.stderr(`cstack: the phase ${name} cannot start.\n${missing.map((m) => `${m}\n`).join("")}`);
      return 1;
    }
    const code = printGuide(io, options.packageRoot, located.run, name, block);
    if (code === 0) markStarted(located.root, located.run, name, now());
    return code;
  } catch (error) {
    return failWith(error, io, "cstack: ");
  }
}
