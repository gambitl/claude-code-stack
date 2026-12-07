import { createReadStream } from "node:fs";
import { readdir, realpath } from "node:fs/promises";
import { basename, dirname, join, sep } from "node:path";
import { createInterface } from "node:readline";

export type Totals = { input: number; cacheCreation: number; cacheRead: number; output: number };
export type Result = {
  mainSessions: number;
  helperTranscripts: number;
  totals: Totals;
  perModel: Map<string, Totals>;
  skippedLines: number;
  unreadableFiles: number;
};

const addTotals = (target: Totals, source: Totals): void => {
  target.input += source.input;
  target.cacheCreation += source.cacheCreation;
  target.cacheRead += source.cacheRead;
  target.output += source.output;
};
const empty = (): Totals => ({ input: 0, cacheCreation: 0, cacheRead: 0, output: 0 });
const MODEL = /^claude-[a-z0-9.-]+$/;

// WHY: Claude Code stores the sessions of a working folder in a project folder under ~/.claude/projects.
// It names that folder after the path of the working folder: every character other than a letter or a digit becomes "-".
// For example, `/home/user/repo.x_y` gives `-home-user-repo-x-y`.
// When the name is longer than 200 characters, Claude Code cuts it and adds "-" and a hash.
// So the name cut at 200 characters, followed by "-", still finds that folder.
export const projectFolderName = (path: string): string => path.replace(/[^a-zA-Z0-9]/g, "-").slice(0, 200);

// Resolve a path through symbolic links. When the path is gone, resolve its nearest parent that exists.
async function resolveLoose(path: string): Promise<string> {
  try {
    return await realpath(path);
  } catch {
    const parent = dirname(path);
    if (parent === path) return path;
    return join(await resolveLoose(parent), basename(path));
  }
}

export async function readLines(
  file: string,
  onLine: (value: Record<string, unknown>) => void,
): Promise<number> {
  let skipped = 0;
  const lines = createInterface({ input: createReadStream(file, "utf8"), crlfDelay: Infinity });
  for await (const line of lines) {
    if (line.trim() === "") continue;
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch {
      skipped++;
      continue;
    }
    if (typeof value === "object" && value !== null) onLine(value as Record<string, unknown>);
  }
  return skipped;
}

// Returns undefined when the folder is gone. Any other failure is counted by the caller as an unreadable file.
async function listDir(path: string, onError: () => void): Promise<string[] | undefined> {
  try {
    return await readdir(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") onError();
    return undefined;
  }
}

export type RunFiles = { files: { path: string; helper: boolean }[]; unreadableFiles: number; folderNames: string[] };

// Writes <home> in place of the part of a folder name that comes from a home folder, so that a message shows no user name.
export function namesForMessage(names: string[], homes: string[]): string[] {
  const homeNames = homes.map(projectFolderName);
  const shown = names.map((name) => {
    const home = homeNames.find((h) => name === h || name.startsWith(`${h}-`));
    return home === undefined ? name : `<home>${name.slice(home.length)}`;
  });
  return [...new Set(shown)];
}

// Finds the main sessions and the helper transcripts that belong to the run, in the order of the scan.
export async function findRunFiles(
  home: string,
  root: string,
  windowStart: Date,
  windowEnd: Date,
  listed: string[],
  planned: string[],
): Promise<RunFiles> {
  const found: RunFiles = { files: [], unreadableFiles: 0, folderNames: [] };
  const projects = join(home, ".claude", "projects");
  const unreadable = () => {
    found.unreadableFiles++;
  };
  const holds = (folder: string, path: string): boolean => path === folder || path.startsWith(folder + sep);
  // The paths of the plan count as written and resolved. A removed folder is resolved through its parent.
  const plannedPaths = new Set(planned);
  for (const path of planned) plannedPaths.add(await resolveLoose(path));
  // The deepest listed worktree that holds the path decides. Without one, only a path of the plan can hold it.
  const counts = (path: string): boolean => {
    let deepest: string | undefined;
    for (const folder of listed) if (holds(folder, path) && (!deepest || folder.length > deepest.length)) deepest = folder;
    if (deepest !== undefined) return deepest === root || plannedPaths.has(deepest);
    return [...plannedPaths].some((folder) => holds(folder, path));
  };
  const inside = async (cwd: string): Promise<boolean> => counts(cwd) || counts(await resolveLoose(cwd));

  const entries = await readdir(projects, { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") unreadable();
    return [];
  });
  // Only the project folders named after the root or a planned path are opened. A longer name starts with one of them and "-".
  const wanted = new Set<string>();
  for (const path of [root, ...planned]) {
    wanted.add(projectFolderName(path));
    wanted.add(projectFolderName(await resolveLoose(path)));
  }
  const wantedNames = [...wanted];
  found.folderNames = wantedNames;
  const named = (folder: string): boolean => wantedNames.some((name) => folder === name || folder.startsWith(`${name}-`));
  for (const folder of entries.filter((entry) => entry.isDirectory() && named(entry.name)).map((entry) => entry.name)) {
    const names = await listDir(join(projects, folder), unreadable);
    for (const name of (names ?? []).filter((entry) => entry.endsWith(".jsonl"))) {
      const file = join(projects, folder, name);
      const cwds = new Set<string>();
      let first = Infinity;
      let last = -Infinity;
      try {
        await readLines(file, (line) => {
          if (typeof line.cwd === "string") cwds.add(line.cwd);
          const time = typeof line.timestamp === "string" ? Date.parse(line.timestamp) : NaN;
          if (!Number.isNaN(time)) {
            first = Math.min(first, time);
            last = Math.max(last, time);
          }
        });
      } catch {
        unreadable();
        continue;
      }
      if (first > windowEnd.getTime() || last < windowStart.getTime()) continue;
      let counted = false;
      for (const cwd of cwds) if (await inside(cwd)) counted = true;
      if (!counted) continue;
      found.files.push({ path: file, helper: false });
      const helpers = join(projects, folder, name.slice(0, -".jsonl".length), "subagents");
      for (const helper of (await listDir(helpers, unreadable)) ?? []) {
        if (helper.endsWith(".jsonl")) found.files.push({ path: join(helpers, helper), helper: true });
      }
    }
  }
  return found;
}

export async function measureSessions(
  home: string,
  root: string,
  windowStart: Date,
  windowEnd: Date,
  listed: string[],
  planned: string[],
): Promise<Result> {
  const found = await findRunFiles(home, root, windowStart, windowEnd, listed, planned);
  const result: Result = {
    mainSessions: 0,
    helperTranscripts: 0,
    totals: empty(),
    perModel: new Map(),
    skippedLines: 0,
    unreadableFiles: found.unreadableFiles,
  };
  // One answer is written on several lines with the same id. Only output_tokens grows, so keep the largest.
  // A line without an id gets a key of its own, so it is always counted.
  const answers = new Map<string, { model: string; totals: Totals }>();
  let anonymous = 0;
  const add = (line: Record<string, unknown>) => {
    if (line.type !== "assistant") return;
    const message = line.message as { id?: unknown; model?: unknown; usage?: Record<string, unknown> } | undefined;
    const usage = message?.usage;
    if (!usage) return;
    const n = (key: string) => (typeof usage[key] === "number" ? (usage[key] as number) : 0);
    const model = typeof message.model === "string" && MODEL.test(message.model) ? message.model : "other model";
    const answer = {
      model,
      totals: {
        input: n("input_tokens"),
        cacheCreation: n("cache_creation_input_tokens"),
        cacheRead: n("cache_read_input_tokens"),
        output: n("output_tokens"),
      },
    };
    const key = typeof message.id === "string" ? `id:${message.id}` : `line:${anonymous++}`;
    const seen = answers.get(key);
    if (!seen || answer.totals.output > seen.totals.output) answers.set(key, answer);
  };

  async function addFile(file: string): Promise<void> {
    try {
      result.skippedLines += await readLines(file, add);
    } catch {
      result.unreadableFiles++;
    }
  }

  for (const file of found.files) {
    if (file.helper) result.helperTranscripts++;
    else result.mainSessions++;
    await addFile(file.path);
  }
  for (const answer of answers.values()) {
    let bucket = result.perModel.get(answer.model);
    if (!bucket) result.perModel.set(answer.model, (bucket = empty()));
    addTotals(result.totals, answer.totals);
    addTotals(bucket, answer.totals);
  }
  return result;
}
