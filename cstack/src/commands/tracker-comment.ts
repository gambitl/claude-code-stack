import { accessSync, constants, readFileSync, realpathSync, statSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { resolve, sep } from "node:path";
import type { Io } from "../io.js";
import { EXIT } from "../manifest.js";
import { locatePlan, PlanLocationError } from "../plan/locate.js";
import { readPublishRecord, writeWaitingComment } from "../publish/record.js";
import { runFolder } from "../run-state.js";
import { checkedTracker } from "../tracker/checked.js";
import { originRepo } from "../tracker/forge.js";
import { NoClientError } from "../tracker/errors.js";
import type { TrackerName } from "../tracker/types.js";
import { openTracker, refuseWithoutClient, resolveTrackerName } from "../tracker/open.js";
import { KEY_HINT, type TrackerDeps, failTracker, findRoot, parseTrackerArgs, trackerName, usageError, warnTo } from "./tracker-common.js";

/** True when the path is a file that cstack can read. */
function readable(path: string): boolean {
  try {
    accessSync(path, constants.R_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

const MAX_BYTES = 65_536;

function real(path: string): string | undefined {
  try {
    return realpathSync(path);
  } catch {
    return undefined;
  }
}

function inside(file: string, folder: string): boolean {
  return file.startsWith(folder.endsWith(sep) ? folder : folder + sep);
}

/**
 * Returns the problem with a comment file, or undefined when it may be posted.
 * WHY: with the rule `Bash(cstack *)`, a ticket that hides instructions could make Claude post a private file
 * on a public issue. So the real path must be in the repository (when git really found one, and it is not the
 * home folder) or in a temporary folder, and the size must fit a GitHub comment.
 */
function problemWith(path: string, gitRoot: string | undefined): string | undefined {
  const file = real(path);
  if (file === undefined) return undefined;
  const roots = [real(tmpdir()), real("/tmp"), real("/private/tmp")].filter((r): r is string => r !== undefined);
  const repo = gitRoot === undefined ? undefined : real(gitRoot);
  if (repo !== undefined && repo !== real(homedir())) roots.push(repo);
  if (!roots.some((r) => inside(file, r))) return `the comment file ${path} must be inside the repository or a temporary folder.`;
  const size = statSync(file).size;
  if (size === 0) return `the comment file ${path} is empty.`;
  if (size > MAX_BYTES) return `the comment file ${path} is larger than ${MAX_BYTES} bytes.`;
  return undefined;
}

/** The hand-off of `--after-publish`: it saves the text in the run folder and posts nothing. */
async function keepWaiting(
  c: { key: string; path: string; text: string; tracker: TrackerName | undefined; root: string; warn: (m: string) => void },
  planFlag: string | undefined,
  io: Io,
  deps: TrackerDeps,
): Promise<number> {
  const name = await resolveTrackerName({ root: c.root, tracker: c.tracker, run: deps.run });
  // The adapter only records the short key, so checkedTracker() gives it and nothing is posted.
  let key = c.key;
  const reject = () => Promise.reject(new Error("not used"));
  const recorder = checkedTracker(
    { readTicket: reject, listGroup: reject, moveState: reject, async addComment(k) { key = k; } },
    name,
    c.warn,
    () => originRepo(deps.run, c.root),
  );
  await recorder.addComment(c.key, real(c.path) ?? c.path);
  let folder: string;
  try {
    const located = locatePlan(deps.cwd, planFlag);
    folder = runFolder(located.root, located.relative);
  } catch (error) {
    if (!(error instanceof PlanLocationError)) throw error;
    io.stderr(`cstack tracker comment: ${error.message}\n`);
    return error.exitCode;
  }
  const done = readPublishRecord(folder)?.comments?.find((entry) => entry.key === key);
  if (done !== undefined) {
    io.stderr(`cstack: the waiting comment on '${key}' was posted at ${done.time}. Post a new comment without --after-publish.\n`);
    return EXIT.refused;
  }
  writeWaitingComment(folder, { key, tracker: name, text: c.text, time: new Date().toISOString() });
  io.stdout(`Saved the text of ${c.path} as a waiting comment on '${key}'. cstack publish posts it once the checks of the pull request are green.\n`);
  return EXIT.ok;
}

/** `cstack tracker comment <key> --body-file <path>`: adds the text of a file as a comment. The text never goes through a shell. */
export async function trackerComment(args: string[], io: Io, deps: TrackerDeps): Promise<number> {
  const parsed = parseTrackerArgs(args, { "body-file": { type: "string" }, tracker: { type: "string" }, "after-publish": { type: "boolean" }, plan: { type: "string" } });
  if ("problem" in parsed) return usageError(io, "comment", parsed.problem);
  const [key, ...extra] = parsed.positionals;
  if (key === undefined) return usageError(io, "comment", "the ticket key is missing.", KEY_HINT);
  if (extra.length > 0) return usageError(io, "comment", `unexpected argument "${extra[0]}".`, KEY_HINT);
  const bodyFile = parsed.values["body-file"];
  if (bodyFile === undefined) return usageError(io, "comment", "--body-file <path> is missing.");
  const tracker = trackerName(parsed.values.tracker);
  if (tracker === "bad") return usageError(io, "comment", "--tracker must be jira, linear, github or gitlab.");
  const afterPublish = parsed.values["after-publish"] === true;
  if (parsed.values.plan !== undefined && !afterPublish) return usageError(io, "comment", "--plan works only with --after-publish.");
  // The file is checked before any program runs, so an unreadable file always exits with 1.
  const path = resolve(deps.cwd, bodyFile);
  if (!readable(path)) {
    io.stderr(`cstack: cstack cannot read the comment file ${path}.\n`);
    return EXIT.refused;
  }
  const top = await deps.run("git", ["rev-parse", "--show-toplevel"], deps.cwd);
  const problem = problemWith(path, top.kind === "ok" && top.stdout.trim() !== "" ? top.stdout.trim() : undefined);
  if (problem !== undefined) {
    io.stderr(`cstack: ${problem}\n`);
    return EXIT.refused;
  }
  const text = afterPublish ? readFileSync(path, "utf8") : "";
  if (afterPublish && !text.includes("{pull-request}")) {
    io.stderr(`cstack: the comment file ${path} does not hold {pull-request}. Write {pull-request} where the link of the pull request goes, or post the comment now without --after-publish.\n`);
    return EXIT.refused;
  }
  try {
    const root = await findRoot(deps);
    const warn = warnTo(io);
    let opened;
    try {
      opened = await openTracker("comment", { root, tracker, run: deps.run, env: deps.env, warn });
    } catch (error) {
      if (!(error instanceof NoClientError)) throw error;
      throw await refuseWithoutClient(error, { root, tracker, run: deps.run, warn }, { comment: { key, path } });
    }
    if (afterPublish) return await keepWaiting({ key, path, text, tracker, root, warn }, parsed.values.plan, io, deps);
    await opened.addComment(key, real(path) ?? path);
    io.stdout(`Added the text of ${path} as a comment on '${key}'.\n`);
    return EXIT.ok;
  } catch (error) {
    return failTracker(error, io);
  }
}
