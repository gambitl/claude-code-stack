import { existsSync, readdirSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { isRunning } from "./commit-lock.js";
import type { Io } from "./io.js";
import { unitFileHashes } from "./unit-test-runs.js";

/** The lines of a list of files, each indented by two spaces. */
export const fileList = (files: string[]): string => files.map((file) => `  ${file}\n`).join("");

/** Returns the files whose hash differs from the saved hashes. */
export function differingFiles(root: string, files: string[], saved: Record<string, string | null> | undefined): string[] {
  const now = unitFileHashes(root, files);
  return files.filter((file) => now[file] !== saved?.[file]);
}

const subfolders = (dir: string): string[] => {
  try {
    return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  } catch {
    return [];
  }
};

/** Returns the marker folders of a run: the unit folders first, by unit number, then the run folder itself. */
export function markersOfRun(runDir: string): string[] {
  const pending = (dir: string) => subfolders(dir).filter((name) => name.endsWith("-pending")).map((name) => join(dir, name));
  const units = subfolders(join(runDir, "units")).filter((name) => /^\d+$/.test(name)).sort((a, b) => Number(a) - Number(b));
  return [...units.flatMap((unit) => pending(join(runDir, "units", unit))), ...pending(runDir)];
}

export type MarkerState =
  | { state: "running"; pid: number }
  | { state: "another worktree"; root: string }
  | { state: "not back"; files: string[] }
  | { state: "back" };

const real = (path: string): string | undefined => {
  try {
    return realpathSync(path);
  } catch {
    return undefined;
  }
};

const filesUnder = (dir: string, prefix = ""): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? filesUnder(join(dir, e.name), `${prefix}${e.name}/`) : [`${prefix}${e.name}`],
  );

// A marker of cstack 0.4.1 has no fingerprints. Its copies in `files` are the files before the patch.
function differFromCopies(folder: string, root: string): string[] {
  const copies = join(folder, "files");
  if (!existsSync(copies)) return [];
  return filesUnder(copies).sort().filter((file) => {
    try {
      return !readFileSync(join(root, file)).equals(readFileSync(join(copies, file)));
    } catch {
      return true;
    }
  });
}

/** Gives the state of one marker for a command that runs in the worktree `root`. */
export function markerState(folder: string, root: string): MarkerState {
  let body: { pid?: unknown; root?: unknown; fingerprints?: unknown } | undefined;
  try {
    const parsed: unknown = JSON.parse(readFileSync(join(folder, "marker.json"), "utf8"));
    if (parsed !== null && typeof parsed === "object") body = parsed;
  } catch {
    body = undefined;
  }
  if (typeof body?.pid === "number" && body.pid !== process.pid && isRunning(body.pid)) return { state: "running", pid: body.pid };
  if (typeof body?.root === "string") {
    const here = real(root);
    const there = real(body.root);
    if (there === undefined || there !== here) return { state: "another worktree", root: body.root };
  }
  const prints = body?.fingerprints;
  const files =
    prints !== null && typeof prints === "object"
      ? differingFiles(root, Object.keys(prints), prints as Record<string, string | null>)
      : differFromCopies(folder, root);
  return files.length === 0 ? { state: "back" } : { state: "not back", files };
}

// The words of a marker come from its place: a break of a unit, or any other temporary patch.
function words(folder: string): { what: string; files: string; reference: string } {
  const unit = /^\d+$/.test(basename(dirname(folder))) && basename(dirname(dirname(folder))) === "units" ? basename(dirname(folder)) : undefined;
  return basename(folder) === "break-pending" && unit !== undefined
    ? { what: `break of unit ${unit}`, files: "files of the unit", reference: "its saved passing run" }
    : { what: "temporary patch", files: "files", reference: "their state before the patch" };
}

const undoAdvice = (m: string, where: string): string =>
  `\`git apply -R --recount ${m}/break.patch\` from the root of ${where}, or copy the files back from ${m}/files.`;

export type MarkerText = { folder: string; text: string; state: MarkerState["state"] };

/** Gives the texts of the markers of a run. With `remove`, it deletes each marker whose files are back. */
export function reviewMarkers(root: string, runDir: string, remove: boolean): { back: MarkerText[]; others: MarkerText[] } {
  const back: MarkerText[] = [];
  const others: MarkerText[] = [];
  for (const folder of markersOfRun(runDir)) {
    const w = words(folder);
    const state = markerState(folder, root);
    const add = (text: string) => others.push({ folder, text, state: state.state });
    if (state.state === "back") {
      back.push({
        folder,
        state: "back",
        text: `An earlier ${w.what} did not finish, but the ${w.files} match ${w.reference}, so cstack removed its marker.`,
      });
      if (remove) rmSync(folder, { recursive: true, force: true });
    } else if (state.state === "running") {
      add(
        `Process ${state.pid} is running a ${w.what} right now, so its patch may be on the files. Wait until it ends. To see whether it still runs, use \`ps -p ${state.pid}\`. If that process is not cstack, put the files back: remove the patch with ${undoAdvice(folder, "the repository")}`,
      );
    } else if (state.state === "another worktree") {
      add(
        `An earlier ${w.what} did not finish in another worktree, ${state.root}, so its patch may still be on the files there. Run this command in that worktree, or put the files back there: remove the patch with ${undoAdvice(folder, "that worktree")}`,
      );
    } else {
      add(
        `An earlier ${w.what} did not finish, and these ${w.files} differ from ${w.reference}:\n${fileList(state.files)}Its patch may still be on disk. Remove it with ${undoAdvice(folder, "the repository")}`,
      );
    }
  }
  return { back, others };
}

/** Removes the markers whose files are back and refuses, with exit code 1, while another marker is left. */
export function refuseForMarkers(io: Io, prefix: string, root: string, runDir: string, own?: string): number | undefined {
  const { back, others } = reviewMarkers(root, runDir, true);
  for (const marker of back) io.stdout(`${prefix}${marker.text}\n`);
  for (const marker of others) {
    const closing =
      own === undefined
        ? ` When the files are right, you may delete the folder ${marker.folder} yourself. Then run this command again.`
        : marker.folder === own && marker.state === "not back"
          ? " Then run this command again. Nothing was applied."
          : ` When the files are right, you may delete the folder ${marker.folder} yourself. Then run this command again. Nothing was applied.`;
    io.stderr(`${prefix}${marker.text}${closing}\n`);
  }
  return others.length > 0 ? 1 : undefined;
}

/** Warns about each marker that is not back, and never removes a marker. */
export function warnForMarkers(io: Io, prefix: string, root: string, runDir: string): void {
  for (const marker of reviewMarkers(root, runDir, false).others) {
    io.stderr(`${prefix}Warning: ${marker.text} When the files are right, you may delete the folder ${marker.folder} yourself.\n`);
  }
}
