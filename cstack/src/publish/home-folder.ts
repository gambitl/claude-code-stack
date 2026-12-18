import { randomBytes } from "node:crypto";
import { realpathSync } from "node:fs";
import { toolFailedAction } from "./next-step.js";
import type { ProgramResult } from "./program.js";
import { redact } from "./remote.js";

type Git = (args: string[], maxBuffer?: number) => ProgramResult;

const MAX_PLACES = 20;
const MAX_PATH = 80;
export const MAX_BUFFER = 256 * 1024 * 1024;

/** The home folder as given, and its real path when that is another value. */
export function homeForms(home: string | undefined): string[] {
  if (home === undefined) return [];
  const given = home.replace(/\/+$/, "");
  const forms = [given];
  try {
    const real = realpathSync(home);
    if (real !== given) forms.push(real);
  } catch {
    // The folder does not exist, so only the given form is used.
  }
  // An empty form and the root folder would match almost any text.
  return forms.filter((form) => form !== "" && form !== "/");
}

export const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Control characters could move the cursor or hide text in a terminal.
export const plain = (text: string) => text.replace(/[\u0000-\u001f\u007f-\u009f]/g, "");

/** Builds the function that shows the home folder path of a text, or undefined when the text holds none. */
export function matcher(forms: string[]): (text: string) => string | undefined {
  const sorted = [...forms].sort((a, b) => b.length - a.length);
  const find = new RegExp(`(?:${sorted.map(escapeRegex).join("|")})(?=/|$|[^A-Za-z0-9_.-]|\\.(?![A-Za-z0-9_-]))`, "g");
  const replace = new RegExp(sorted.map(escapeRegex).join("|"), "g");
  return (text) => {
    const first = [...text.matchAll(find)][0];
    if (first === undefined) return undefined;
    const rest = text.slice(first.index);
    // A commit message or a pull request body has several lines, and only the line of the match is shown.
    const end = rest.search(/[ \t\r\n"'`<>]/);
    const path = end === -1 ? rest : rest.slice(0, end);
    const short = plain(path.replace(replace, "~"));
    return short.length > MAX_PATH ? `${short.slice(0, MAX_PATH)}…` : short;
  };
}

/** Replaces every form of the home folder by `~` and removes control characters. */
export const hideHome = (forms: string[], text: string) =>
  plain(text.replace(new RegExp([...forms].sort((a, b) => b.length - a.length).map(escapeRegex).join("|"), "g"), "~"));

interface Place {
  where: string;
  shown: string;
}

/** Reads the added lines of a patch, with the file name and the line number of each. */
function addedLines(patch: string): { file: string; line: number; text: string }[] {
  const found: { file: string; line: number; text: string }[] = [];
  const lines = patch.split("\n");
  let file: string | undefined;
  for (let i = 0; i < lines.length; i++) {
    const text = lines[i];
    if (text.startsWith("+++ ")) {
      file = text === "+++ /dev/null" ? undefined : text.replace(/^\+\+\+ "?b\//, "").replace(/"$/, "");
      continue;
    }
    const hunk = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(text);
    if (!hunk) continue;
    let removed = hunk[1] === undefined ? 1 : Number(hunk[1]);
    let added = hunk[3] === undefined ? 1 : Number(hunk[3]);
    let line = Number(hunk[2]);
    while ((removed > 0 || added > 0) && i + 1 < lines.length) {
      const body = lines[++i];
      if (body.startsWith("\\")) continue;
      if (body.startsWith("-")) removed--;
      else if (body.startsWith(" ")) {
        removed--;
        added--;
        line++;
      }
      else if (body.startsWith("+")) {
        added--;
        if (file !== undefined) found.push({ file, line, text: body.slice(1) });
        line++;
      }
    }
  }
  return found;
}

/** Gives the refusals for a push that would make a path of the home folder public. The list is empty when the push is fine. */
export function homeFolderProblems(git: Git, home: string | undefined, target: string, run: string, pullRequest?: { title: string; body: string }): string[] {
  // brokenRules() refuses a checked-out branch that differs from the run state, so HEAD names the branch.
  const branch = git(["symbolic-ref", "--short", "-q", "HEAD"]).stdout.trim();
  const forms = homeForms(home);
  if (forms.length === 0) return [];
  const verify = (ref: string) => git(["rev-parse", "--verify", "-q", "--end-of-options", `${ref}^{commit}`]).ok;
  const ref = [`refs/remotes/origin/${target}`, `refs/heads/${target}`].find(verify);
  if (ref === undefined) {
    return [
      `cstack cannot tell which commits the push would send, because neither \`origin/${target}\` nor \`${target}\` exists. Run \`git fetch origin ${target}\`, then run \`cstack publish --run ${run}\` again.`,
    ];
  }
  // A random separator cannot appear in a patch, unlike a NUL byte, which git prints for a file that only holds a NUL late.
  const separator = `cstack-${randomBytes(16).toString("hex")}`;
  const log = git(
    [
      "-c", "core.quotePath=off", "log", "-p", "-U0", "--no-color", "--no-ext-diff", "--no-textconv", "--no-renames",
      "--no-show-signature", "--src-prefix=a/", "--dst-prefix=b/", "--inter-hunk-context=0", `--format=${separator}%h${separator}%B${separator}`,
      "--end-of-options", "HEAD", `^${ref}`, ...(branch !== "" && verify(`refs/remotes/origin/${branch}`) ? [`^refs/remotes/origin/${branch}`] : []), "--",
    ],
    MAX_BUFFER,
  );
  const show = matcher(forms);
  if (!log.ok) {
    const reason = hideHome(forms, redact(log.stderr.split("\n")[0]));
    return [`cstack could not read the commits of the push to look for a path in your home folder: ${reason}. ${toolFailedAction(run)}`];
  }
  const parts = log.stdout.split(separator);
  const commits: { id: string; message: string; patch: string }[] = [];
  for (let i = 1; i + 2 < parts.length; i += 3) commits.push({ id: parts[i], message: parts[i + 1], patch: parts[i + 2] });
  const places: Place[] = [];
  for (const { id, message, patch } of commits.reverse()) {
    const inMessage = show(message);
    if (inMessage !== undefined) places.push({ where: `the message of commit ${id}`, shown: inMessage });
    for (const added of addedLines(patch)) {
      const shown = show(added.text);
      if (shown !== undefined) places.push({ where: `\`${plain(added.file)}\` line ${added.line}, added by commit ${id}`, shown });
    }
  }
  if (pullRequest) {
    for (const [where, text] of [["the pull request title", pullRequest.title], ["the pull request body", pullRequest.body]]) {
      const shown = show(text);
      if (shown !== undefined) places.push({ where, shown });
    }
  }
  if (places.length === 0) return [];
  const lines = places.slice(0, MAX_PLACES).map((p) => `  - ${p.where}: \`${p.shown}\``);
  if (places.length > MAX_PLACES) lines.push(`  - and ${places.length - MAX_PLACES} more places`);
  return [
    `These places hold a path in your home folder, which this push would make public. Remove the path from each place. A later commit that removes it is not enough, because the push still sends the commit that adds it. For a line of a file, remove the path in a new commit made with \`git commit --fixup=<commit>\`, where \`<commit>\` is the commit that the line names. Then run \`git -c sequence.editor=: rebase -i --autosquash ${ref.replace(/^refs\/(?:remotes|heads)\//, "")}\`, which folds that commit into the one that added the path without opening an editor. For a commit message, stop and ask the user, because git cannot reword a commit message without an editor.\n` +
      lines.join("\n"),
  ];
}
