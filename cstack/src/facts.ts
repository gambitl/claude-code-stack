import { readFileSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";

export type FactSource =
  | { kind: "file"; path: string; line: number; quote: string }
  | { kind: "user"; date: string }
  | { kind: "ticket"; key: string };

export interface Fact {
  line: number;
  text: string;
  source: FactSource;
}

export function pathProblem(path: string): string | undefined {
  if (!/^[A-Za-z0-9._/@+-]+$/.test(path)) {
    return `The path \`${path}\` holds a character that a unit path does not allow. Use ASCII letters, digits and . _ - / @ + only.`;
  }
  if (path.startsWith("/")) return `The path \`${path}\` starts with /. A unit path is relative to the repository root.`;
  if (path.startsWith("-")) return `The path \`${path}\` starts with -. A unit path never starts with a dash.`;
  if (path.endsWith("/")) return `The path \`${path}\` ends with /. Name a file.`;
  if (path.split("/").some((part) => part === "" || part === "." || part === "..")) {
    return `The path \`${path}\` has an empty, . or .. part (the .. part leaves the repository).`;
  }
  // Git runs the hooks in .git, and macOS treats .GIT as the same folder.
  if (path.split("/").some((part) => part.toLowerCase() === ".git")) {
    return `The path \`${path}\` has a .git part. A unit never writes inside the git folder.`;
  }
  return undefined;
}

export function realDate(date: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === date;
}

// The rest of a fact line after ` Source: `: a whole valid source, or the reason it is not one.
export function readSource(rest: string): FactSource | string {
  if (rest.startsWith("the user")) {
    const user = /^the user, on (.+)$/.exec(rest);
    if (!user) return "A user source is `Source: the user, on <YYYY-MM-DD>`.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(user[1])) return `The date \`${user[1]}\` of a user source is not in the form YYYY-MM-DD.`;
    return { kind: "user", date: user[1] };
  }
  if (rest.startsWith("the ticket")) {
    const ticket = /^the ticket (\S+)$/.exec(rest);
    if (!ticket) return "A ticket source is `Source: the ticket <key>`, with a key without spaces.";
    return { kind: "ticket", key: ticket[1] };
  }
  const file = /^`([^`]*)`, line (\d+): "(.+)"$/.exec(rest);
  if (!file) {
    return 'A file source is `Source: `<path>`, line <n>: "<the quoted text>"`. The quoted text is not empty and ends the line.';
  }
  const line = Number(file[2]);
  if (line < 1) return "The line number of a file source is a number from 1.";
  const problem = pathProblem(file[1]);
  if (problem) return problem;
  return { kind: "file", path: file[1], line, quote: file[3] };
}

/** The text and the source of one fact line, or the reason the line is not a fact. */
export function readFactLine(text: string): { text: string; source: FactSource } | string {
  const SOURCE = " Source: ";
  const row = text.trimEnd();
  const form = "A fact line is `- <the fact> Source: <the source>`.";
  if (!row.startsWith("- ")) return form;
  // The source starts at the first ` Source: ` whose rest is a whole valid source.
  let firstReason: string | undefined;
  for (let at = row.indexOf(SOURCE); at !== -1; at = row.indexOf(SOURCE, at + 1)) {
    const factText = row.slice(2, at).trim();
    const source = readSource(row.slice(at + SOURCE.length));
    if (typeof source === "string") firstReason ??= source;
    else if (factText === "") firstReason ??= "The fact text is empty.";
    else return { text: factText, source };
  }
  return firstReason ?? `The fact has no \` Source: \`. ${form}`;
}

/** One message for each fact whose source is not a real date, or not a real line of a real file inside the repository. */
export function factProblems(root: string, facts: Fact[], place: "plan" | "page"): string[] {
  const problems: string[] = [];
  for (const fact of facts) {
    const where = `The fact at line ${fact.line} of the ${place}:`;
    const source = fact.source;
    if (source.kind === "ticket") continue;
    if (source.kind === "user") {
      if (!realDate(source.date)) problems.push(`${where} its user source has no real date in the form YYYY-MM-DD.`);
      continue;
    }
    const unreadable = `${where} the file \`${source.path}\` cannot be read.`;
    let message: string | undefined;
    try {
      message = fileProblem(root, where, source);
    } catch {
      message = unreadable;
    }
    if (message) problems.push(message);
  }
  return problems;
}

function fileProblem(root: string, where: string, source: { path: string; line: number; quote: string }): string | undefined {
  if (source.quote.trim() === "") return `${where} its quoted text holds only spaces.`;
  const unreadable = `${where} the file \`${source.path}\` cannot be read.`;
  const realRoot = realpathSync(root);
  const outside = `${where} its file is outside the repository.`;
  if (leaves(realRoot, resolve(realRoot, source.path))) return outside;
  let real: string;
  try {
    real = realpathSync(resolve(realRoot, source.path));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === "ENOENT" || code === "ENOTDIR" ? `${where} the file \`${source.path}\` does not exist.` : unreadable;
  }
  if (leaves(realRoot, real)) return outside;
  if (relative(realRoot, real).split(sep).some((part) => part.toLowerCase() === ".git")) {
    return `${where} its file is inside the git folder.`;
  }
  if (!statSync(real).isFile()) return `${where} \`${source.path}\` is not a regular file.`;
  const lines = readFileSync(real, "utf8").split(/\r?\n/);
  if (lines[lines.length - 1] === "") lines.pop();
  if (lines.length < source.line) return `${where} the file \`${source.path}\` ends before line ${source.line}.`;
  if (!lines[source.line - 1]!.trim().includes(source.quote.trim())) {
    return `${where} line ${source.line} of \`${source.path}\` does not hold the quoted text.`;
  }
  return undefined;
}

/** True when the path is the root itself or is not inside it. */
function leaves(root: string, path: string): boolean {
  const rel = relative(root, path);
  return rel === "" || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel);
}
