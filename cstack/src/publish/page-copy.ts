// WHY: ADR-ART-A (docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md). The page of a run lives in the run folder, which git never commits,
// so `cstack publish` keeps a copy of the page as an HTML file in docs/plans, in its own commit.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { targetRef } from "../branches.js";
import { commitLockPath, withCommitLock } from "../commit-lock.js";
import { localTime } from "../local-time.js";
import { readStoredPage } from "../page/store.js";
import { readVisuals } from "../page/run-html.js";
import type { RunState } from "../run-state.js";
import { PublishFailure } from "./branch.js";
import { escapeRegex, homeForms, matcher, plain } from "./home-folder.js";
import { findHomePaths } from "./home-paths.js";
import { publishCommand } from "./next-step.js";
import type { ProgramResult } from "./program.js";

type Git = (args: string[], maxBuffer?: number) => ProgramResult;

export const PLANS_FOLDER = "docs/plans";
const MAX_SLUG = 50;

/** The ticket id of a ticket key: the key without its leading `#`, as the plan files and the retrospectives write it. */
export const ticketId = (ticket: string) => ticket.replace(/^#/, "");

/** The slug of a pull request title: no leading conventional prefix, lowercase letters and digits with single dashes, cut at a dash near 50 characters. */
export function slugOf(title: string): string {
  const words = title
    .replace(/^\s*[A-Za-z]+(?:\([^)]*\))?!?:\s*/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  let slug = words;
  if (slug.length > MAX_SLUG) {
    const cut = slug.slice(0, MAX_SLUG);
    slug = slug[MAX_SLUG] === "-" || !cut.includes("-") ? cut : cut.slice(0, cut.lastIndexOf("-"));
    slug = slug.replace(/-+$/, "");
  }
  return slug === "" ? "page" : slug;
}

/** The local date of the clock, as `YYYY-MM-DD`. */
const localDate = (ms: number) => localTime(new Date(ms)).slice(0, 10);

export interface CopyPlan {
  /** The path of the copy, from the root of the repository. */
  path: string;
  /** True when the committed tree already holds the file, so the next commit updates it. */
  exists: boolean;
  subject: string;
}

/**
 * Chooses the file of the copy. A copy that this branch added since its target branch keeps its name.
 * Otherwise the name holds the local date, the ticket id and the slug of the title of the pull request.
 */
export function planCopy(git: Git, root: string, state: RunState, title: string, now: number): CopyPlan | undefined {
  const id = ticketId(state.ticket);
  let base: string;
  try {
    base = targetRef(root, state.targetBranch as string);
  } catch {
    return undefined;
  }
  const added = git(["log", "--no-renames", "--diff-filter=A", "--name-only", "--format=", "--end-of-options", `${base}..HEAD`, "--", `${PLANS_FOLDER}/`]);
  const mine = new RegExp(`^${PLANS_FOLDER}/\\d{4}-\\d{2}-\\d{2}-${escapeRegex(id)}-.+\\.html$`);
  const earlier = added.ok ? added.stdout.split("\n").filter((f) => mine.test(f) && git(["cat-file", "-e", `HEAD:${f}`]).ok) : [];
  const path = earlier.at(-1) ?? `${PLANS_FOLDER}/${localDate(now)}-${id}-${slugOf(title)}.html`;
  const exists = git(["cat-file", "-e", `HEAD:${path}`]).ok;
  return { path, exists, subject: `docs: ${exists ? "update" : "add"} the page of the run of ticket ${state.ticket}` };
}

/**
 * Lists, for a text, each line that holds a path of a home folder, as `line <n>: <path>`.
 * It always finds the home folder of the current user. With `strict`, it also finds every other home folder except the sample names.
 */
function homeLines(text: string, forms: string[], strict: boolean): string[] {
  const own = forms.length > 0 ? matcher(forms) : () => undefined;
  const found: string[] = [];
  text.split("\n").forEach((line, index) => {
    const shown = own(line) ?? (strict ? findHomePaths(line)[0] : undefined);
    if (shown !== undefined) found.push(`line ${index + 1}: \`${plain(shown)}\``);
  });
  return found;
}

/**
 * Gives one refusal when the page, a visual of the page or the reason of the line "no new behaviour" holds a path of a home folder.
 * It reads the sources and not the HTML, because each SVG goes into the HTML in base64.
 * `strict` is the setting `strictHomePaths`, which adds the rule of the sample names.
 */
export function pageHomeProblems(
  runFolder: string,
  run: string,
  home: string | undefined,
  noNewBehaviour: string | undefined,
  strict: boolean,
): string[] {
  const page = readStoredPage(runFolder);
  if (page === undefined) return [];
  const forms = homeForms(home);
  const places: string[] = [];
  const add = (where: string, text: string) => {
    for (const found of homeLines(text, forms, strict)) places.push(`  - ${where}, ${found}`);
  };
  add("the page", page);
  for (const [name, content] of readVisuals(runFolder, page)) {
    if (content.kind === "svg") add(`the visual \`${plain(name)}\``, Buffer.from(content.bytes).toString("utf8"));
    else if (content.kind === "sketch") add(`the visual \`${plain(name)}\``, content.text);
  }
  if (noNewBehaviour !== undefined) add("the reason of the line \"no new behaviour\"", noNewBehaviour);
  if (places.length === 0) return [];
  const rule = strict
    ? " The setting `strictHomePaths` of `.cstack/settings.json` is true, so every home folder counts, except the sample names `user`, `someone` and `runner`."
    : "";
  return [
    `cstack publish keeps a copy of the page in the repository, so the page must hold no path of a home folder.${rule} These places hold one:\n${places.join("\n")}\nRemove each path from the page or the visual, and use a sample name such as \`user\`. Store the page again with \`cstack page save <file> --run ${run}\`. When the path is in the reason of the line "no new behaviour", tell the user, because only a new run can record that line again. Then run ${publishCommand(run)} again.`,
  ];
}

/** Gives one refusal when `commitSubjectPattern` does not accept the subject of the commit of the copy. */
export function copySubjectProblems(plan: CopyPlan | undefined, pattern: string | undefined, run: string): string[] {
  if (plan === undefined || pattern === undefined || new RegExp(pattern).test(plan.subject)) return [];
  return [
    `The commit of the copy of the page would have the subject "${plain(plan.subject)}", which does not match the pattern \`${plain(pattern)}\` of \`commitSubjectPattern\` in \`.cstack/settings.json\`. Only the user may change that pattern. Stop and ask the user to widen it so that this subject matches. Run ${publishCommand(run)} again only after the answer of the user.`,
  ];
}

export type CopyResult = { kind: "added" | "updated" | "unchanged"; path: string; committed: boolean };

/**
 * Writes the copy and commits it on its own path, while it holds the commit lock. It makes no commit when the file is the same as the committed one.
 * When the commit fails, it puts the file back, so that the next publish does not refuse an uncommitted change.
 */
export async function writePageCopy(o: { root: string; run: string; git: Git; plan: CopyPlan; html: string; lockWaitMs: number }): Promise<CopyResult> {
  const { root, git, plan, html } = o;
  const file = join(root, plan.path);
  const committed = plan.exists ? git(["show", `HEAD:${plan.path}`]) : undefined;
  if (committed !== undefined && committed.ok && committed.stdout === html && existsSync(file) && readFileSync(file, "utf8") === html) {
    return { kind: "unchanged", path: plan.path, committed: false };
  }
  const failure = (reason: string) =>
    new PublishFailure(`cstack could not commit the copy of the page at ${plan.path}, so nothing was pushed: ${plain(reason)}\nSolve the cause that git names, for example a failing git hook, then run ${publishCommand(o.run)} again.`, 5, true);
  const locked = await withCommitLock(commitLockPath(root), 0, o.lockWaitMs, () => {
    const before = plan.exists ? readFileSync(file) : undefined;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, html);
    const added = git(["add", "--", plan.path]);
    const made = added.ok ? git(["commit", "-m", plan.subject, "--", plan.path]) : added;
    if (made.ok) return undefined;
    // Put the file back as it was, in the index and in the working tree.
    if (before === undefined) {
      git(["rm", "-q", "-f", "--cached", "--ignore-unmatch", "--", plan.path]);
      rmSync(file, { force: true });
    } else {
      git(["reset", "-q", "HEAD", "--", plan.path]);
      writeFileSync(file, before);
    }
    return (made.stderr || made.stdout).trim().split("\n").slice(-3).join(" ");
  });
  if (!locked.ok) {
    throw new PublishFailure(
      `${locked.message} cstack writes the copy of the page only while it holds the commit lock, so it wrote nothing. Run ${publishCommand(o.run)} again when that process ends.`,
      5,
      true,
    );
  }
  if (locked.value !== undefined) throw failure(locked.value);
  return { kind: plan.exists ? "updated" : "added", path: plan.path, committed: true };
}
