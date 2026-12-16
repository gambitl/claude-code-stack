// WHY: ADR-ART-A (docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md).
// The page is the one markdown file that a run keeps for its reader: three fixed places, and the visuals that it names.
import { scan } from "../markdown-scan.js";
import { readFactLine, type Fact } from "../facts.js";

export const PAGE_PLACES = ["Sourced facts", "Decisions taken alone", "Pull request"] as const;
export type PagePlace = (typeof PAGE_PLACES)[number];

export interface PageRead {
  facts: Fact[];
  decisions: { line: number; text: string }[];
  /** `undefined` means that the place is missing or badly written. */
  pullRequest: { title: string; body: string } | "not yet" | undefined;
  visuals: { line: number; title: string; name: string }[];
  problems: { line: number; place?: PagePlace; rule: string }[];
}

const PULL_REQUEST_FORM =
  "The pull request place holds the words `not yet`, or a line `Title: <title>` and then the body in a block that opens with four backticks and the word markdown and closes with four backticks.";
const EMPTY: Record<PagePlace, string> = {
  "Sourced facts": "The place is empty. Write one line per fact, or the word `none`.",
  "Decisions taken alone": "The place is empty. Write one line per decision, or the word `none`.",
  "Pull request":
    "The place is empty. Write the words `not yet`, or a line `Title: <title>` and the body in a block that opens with four backticks and the word markdown.",
};
export const VISUAL_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(?:svg|html)$/;

export function readPage(text: string): PageRead {
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === "") lines.pop();
  const { headings, comments, fenced, problems: scanProblems } = scan(lines);
  const problems: PageRead["problems"] = [...scanProblems];
  const page: PageRead = { facts: [], decisions: [], pullRequest: undefined, visuals: [], problems };

  const boundaries = headings.filter((heading) => heading.level <= 2);
  const contentOf = (first: number, last: number) => {
    const found: { line: number; text: string }[] = [];
    for (let line = first; line <= last; line++) {
      const content = lines[line - 1];
      if (content.trim() !== "" && !comments.has(line)) found.push({ line, text: content });
    }
    return found;
  };

  for (const place of PAGE_PLACES) {
    const found = boundaries.filter((heading) => heading.level === 2 && heading.text === place);
    if (found.length === 0) {
      problems.push({ line: Math.max(lines.length, 1), place, rule: `The page has no heading \`## ${place}\`. Write it once, at level 2, with its English name.` });
      continue;
    }
    for (const again of found.slice(1)) {
      problems.push({ line: again.line, place, rule: `The heading \`## ${place}\` appears a second time here. Each fixed place appears once.` });
    }
    const heading = found[0];
    const next = boundaries.find((candidate) => candidate.line > heading.line);
    const last = (next?.line ?? lines.length + 1) - 1;
    const content = contentOf(heading.line + 1, last);
    if (content.length === 0) {
      problems.push({ line: heading.line, place, rule: EMPTY[place] });
      continue;
    }
    if (place === "Pull request") {
      page.pullRequest = readPullRequest(lines, content, last, comments, (line, rule) => problems.push({ line, place, rule }));
      continue;
    }
    if (content.length === 1 && content[0].text.trim() === "none") continue;
    const noun = place === "Sourced facts" ? "a fact" : "a decision";
    for (const { line, text } of content) {
      if (text.trim() === "none") {
        problems.push({ line, place, rule: `The word \`none\` cannot sit next to ${noun}. Remove it.` });
      } else if (place === "Sourced facts") {
        const fact = readFactLine(text);
        if (typeof fact === "string") problems.push({ line, place, rule: fact });
        else page.facts.push({ line, ...fact });
      } else {
        const decision = /^- (\S.*)$/.exec(text.trimEnd());
        if (decision) page.decisions.push({ line, text: decision[1].trim() });
        else problems.push({ line, place, rule: "A decision line is `- <the decision>`." });
      }
    }
  }

  readVisuals(lines, comments, fenced, page);
  problems.sort((a, b) => a.line - b.line);
  return page;
}

function readPullRequest(
  lines: string[],
  content: { line: number; text: string }[],
  last: number,
  comments: Set<number>,
  refuse: (line: number, rule: string) => void,
): PageRead["pullRequest"] {
  if (content[0].text.trim() === "not yet") {
    if (content.length === 1) return "not yet";
    refuse(content[1].line, PULL_REQUEST_FORM);
    return undefined;
  }
  const title = /^Title: (\S.*)$/.exec(content[0].text.trimEnd())?.[1].trim();
  if (title === undefined) {
    refuse(content[0].line, PULL_REQUEST_FORM);
    return undefined;
  }
  const open = content[1];
  if (!open || !/^````markdown[ \t]*$/.test(open.text)) {
    refuse(open?.line ?? content[0].line, PULL_REQUEST_FORM);
    return undefined;
  }
  let close: number | undefined;
  for (let line = open.line + 1; line <= last; line++) {
    if (/^````[ \t]*$/.test(lines[line - 1])) {
      close = line;
      break;
    }
  }
  if (close === undefined) {
    refuse(open.line, PULL_REQUEST_FORM);
    return undefined;
  }
  const extra = content.find((entry) => entry.line > close! && !comments.has(entry.line));
  if (extra) {
    refuse(extra.line, PULL_REQUEST_FORM);
    return undefined;
  }
  return { title, body: lines.slice(open.line, close - 1).join("\n") };
}

function readVisuals(lines: string[], comments: Set<number>, fenced: Set<number>, page: PageRead): void {
  const byLowerCase = new Map<string, string>();
  lines.forEach((raw, index) => {
    const line = index + 1;
    if (comments.has(line) || fenced.has(line)) return;
    const text = raw.replace(/(`+).*?\1/g, "");
    for (const match of text.matchAll(/!\[([^\]]*)\]\(([^)\s]*)\)/g)) {
      const name = match[2];
      if (!VISUAL_NAME.test(name)) {
        page.problems.push({
          line,
          rule: `The visual \`${name}\` is not a plain file name. Its name uses only letters, digits, dots, dashes and underscores, starts with a letter or a digit, and ends with \`.svg\` or \`.html\`.`,
        });
        continue;
      }
      const first = byLowerCase.get(name.toLowerCase());
      if (first === name) continue;
      if (first !== undefined) {
        page.problems.push({
          line,
          rule: `The visuals \`${first}\` and \`${name}\` differ only by the case of their letters. macOS sees them as one file, so give them names that differ in another way.`,
        });
        continue;
      }
      byLowerCase.set(name.toLowerCase(), name);
      page.visuals.push({ line, title: match[1], name });
    }
  });
}
