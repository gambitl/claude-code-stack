// WHY: ADR-ART-A (docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md).
// The page file shows text that a run wrote, so the converter escapes every text first and adds a tag second.
import { scan } from "../markdown-scan.js";

export type VisualContent =
  | { kind: "svg"; bytes: Uint8Array }
  | { kind: "sketch"; text: string }
  | { kind: "missing" };

export interface MarkdownOptions {
  /** Keys are `<line>:<name>`, for the visuals that `readPage()` returned. */
  visuals?: Map<string, VisualContent>;
  /** Gets the line number and the text of a list item. It may return the inner HTML of the `<li>`. */
  listItem?: (line: number, text: string) => string | undefined;
  /** Lines that the converter leaves out, as if they were blank. */
  omit?: Set<number>;
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

type Mark = "**" | "*" | "_" | "[" | "![";
interface Open {
  mark: Mark;
  at: number; // index in the output parts
  from: number; // index in the text of the mark
}

const isSpace = (char: string | undefined) => char === undefined || /\s/.test(char);
const isWord = (char: string | undefined) => char !== undefined && /[A-Za-z0-9]/.test(char);

/** Marks of the text, read once from left to right. It escapes the whole text first. */
export function inlineToHtml(text: string): string {
  const s = escapeHtml(text);
  const out: string[] = [];
  const stack: Open[] = [];
  const open: Record<Mark, number> = { "**": 0, "*": 0, _: 0, "[": 0, "![": 0 };

  // Indexes found ahead: each pointer only moves forward, so the whole pass stays linear.
  const runs = new Map<number, number[]>();
  const runPointer = new Map<number, number>();
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== "`") continue;
    let end = i;
    while (s[end] === "`") end++;
    const starts = runs.get(end - i) ?? [];
    starts.push(i);
    runs.set(end - i, starts);
    i = end - 1;
  }
  const forward = (positions: number[], pointer: { at: number }, from: number) => {
    while (pointer.at < positions.length && positions[pointer.at] < from) pointer.at++;
    return positions[pointer.at];
  };
  const parens: number[] = [];
  const spaces: number[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === ")") parens.push(i);
    if (/\s/.test(s[i])) spaces.push(i);
  }
  const parenPointer = { at: 0 };
  const spacePointer = { at: 0 };

  // Pops every mark above and including `index`, and turns each one back into plain text.
  const unwind = (index: number) => {
    while (stack.length > index) {
      const entry = stack.pop()!;
      open[entry.mark]--;
    }
  };
  const close = (mark: "**" | "*" | "_", tag: string) => {
    const index = stack.map((entry) => entry.mark).lastIndexOf(mark);
    const entry = stack[index];
    unwind(index);
    out[entry.at] = `<${tag}>`;
    out.push(`</${tag}>`);
  };
  const lastOpen = (mark: Mark) => {
    for (let index = stack.length - 1; index >= 0; index--) if (stack[index].mark === mark) return index;
    return -1;
  };

  let i = 0;
  while (i < s.length) {
    const char = s[i];
    if (char === "`") {
      let end = i;
      while (s[end] === "`") end++;
      const size = end - i;
      const pointer = runPointer.get(size) ?? 0;
      const box = { at: pointer };
      const closer = forward(runs.get(size)!, box, end);
      runPointer.set(size, box.at);
      if (closer === undefined) {
        out.push(s.slice(i, end));
        i = end;
      } else {
        out.push(`<code>${s.slice(end, closer)}</code>`);
        i = closer + size;
      }
    } else if (char === "*" || char === "_") {
      const mark: "**" | "*" | "_" = char === "_" ? "_" : s[i + 1] === "*" ? "**" : "*";
      const end = i + mark.length;
      const before = s[i - 1];
      const after = s[end];
      const canClose = open[mark] > 0 && !isSpace(before) && !(char === "_" && isWord(after)) && out.length - 1 !== stack[lastOpen(mark)]?.at;
      const canOpen = !isSpace(after) && !(char === "_" && isWord(before));
      if (canClose) {
        close(mark, mark === "**" ? "strong" : "em");
      } else if (canOpen) {
        stack.push({ mark, at: out.length, from: i });
        open[mark]++;
        out.push(mark);
      } else {
        out.push(mark);
      }
      i = end;
    } else if (char === "[" || (char === "!" && s[i + 1] === "[")) {
      const mark: Mark = char === "[" ? "[" : "![";
      stack.push({ mark, at: out.length, from: i });
      open[mark]++;
      out.push(mark);
      i += mark.length;
    } else if (char === "]") {
      const hasOpener = open["["] + open["!["] > 0;
      let linked = false;
      if (hasOpener) {
        let index = stack.length - 1;
        while (stack[index].mark !== "[" && stack[index].mark !== "![") index--;
        const opener = stack[index];
        const address = i + 2;
        if (opener.mark === "[" && s[i + 1] === "(" && s.startsWith("https://", address)) {
          const closer = forward(parens, parenPointer, address);
          const space = forward(spaces, spacePointer, address);
          if (closer !== undefined && (space === undefined || space > closer) && i > opener.from + 1) {
            const label = s.slice(opener.from + 1, i);
            unwind(index);
            out.length = opener.at;
            out.push(`<a href="${s.slice(address, closer)}">${label}</a>`);
            i = closer + 1;
            linked = true;
          }
        }
        if (!linked) unwind(index);
      }
      if (!linked) {
        out.push("]");
        i++;
      }
    } else {
      let end = i + 1;
      while (end < s.length && !"`*_[]!".includes(s[end])) end++;
      out.push(s.slice(i, end));
      i = end;
    }
  }
  return out.join("");
}

const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
const FENCE_CLOSE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
const LIST_ITEM = /^ *(?:([-*])|\d+\.) +(.*)$/;
const IMAGE = /!\[([^\]]*)\]\(([^)\s]*)\)/g;

function visualHtml(content: VisualContent, title: string, name: string): string {
  if (content.kind === "svg") {
    return `<img alt="${escapeHtml(title)}" src="data:image/svg+xml;base64,${Buffer.from(content.bytes).toString("base64")}">`;
  }
  if (content.kind === "sketch") {
    return `<iframe sandbox="" title="${escapeHtml(title)}" srcdoc="${escapeHtml(content.text)}"></iframe>`;
  }
  return escapeHtml(`The visual ${name} is missing from the page folder of the run.`);
}

export function markdownToHtml(text: string, options: MarkdownOptions = {}): string {
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === "") lines.pop();
  const { headings, comments, fenced } = scan(lines);
  const headingAt = new Map(headings.map((heading) => [heading.line, heading]));
  const blocks: string[] = [];

  // Text of a line, with the visuals that the map holds for it. Everything else goes through inlineToHtml().
  const lineToHtml = (raw: string, line: number): string => {
    const visuals = options.visuals;
    if (!visuals || !raw.includes("![")) return inlineToHtml(raw);
    const ranges: { from: number; to: number; html: string }[] = [];
    const seen = new Set<string>();
    const codeFree = raw.replace(/(`+)[^`]*?\1/g, (span) => " ".repeat(span.length));
    for (const match of codeFree.matchAll(IMAGE)) {
      const name = match[2];
      const content = visuals.get(`${line}:${name}`);
      if (!content || seen.has(name)) continue;
      seen.add(name);
      ranges.push({ from: match.index, to: match.index + match[0].length, html: visualHtml(content, match[1], name) });
    }
    let html = "";
    let at = 0;
    for (const range of ranges) {
      html += inlineToHtml(raw.slice(at, range.from)) + range.html;
      at = range.to;
    }
    return html + inlineToHtml(raw.slice(at));
  };

  let paragraph: string[] = [];
  let comment: string[] = [];
  let list: { tag: "ul" | "ol"; items: string[] } | undefined;
  const flush = () => {
    if (paragraph.length) blocks.push(`<p>${paragraph.join("<br>")}</p>`);
    if (comment.length) blocks.push(`<p>${comment.join("<br>")}</p>`);
    if (list) blocks.push(`<${list.tag}>${list.items.map((item) => `<li>${item}</li>`).join("")}</${list.tag}>`);
    paragraph = [];
    comment = [];
    list = undefined;
  };

  let listMark = "";
  let code: { char: string; size: number; lines: string[] } | undefined;
  lines.forEach((raw, index) => {
    const line = index + 1;
    if (code) {
      const closer = FENCE_CLOSE.exec(raw);
      if (closer && closer[1][0] === code.char && closer[1].length >= code.size) {
        blocks.push(`<pre><code>${code.lines.map(escapeHtml).join("\n")}</code></pre>`);
        code = undefined;
      } else {
        code.lines.push(raw);
      }
      return;
    }
    if (fenced.has(line)) {
      flush();
      const opener = FENCE_OPEN.exec(raw)!;
      code = { char: opener[1][0], size: opener[1].length, lines: [] };
      return;
    }
    if (options.omit?.has(line) || raw.trim() === "") return flush();
    if (comments.has(line)) {
      if (paragraph.length || list) flush();
      comment.push(escapeHtml(raw));
      return;
    }
    const heading = headingAt.get(line);
    if (heading) {
      flush();
      blocks.push(`<h${heading.level}>${inlineToHtml(heading.text)}</h${heading.level}>`);
      return;
    }
    const item = LIST_ITEM.exec(raw);
    if (item) {
      if (paragraph.length || comment.length) flush();
      const tag = item[1] ? "ul" : "ol";
      const kind = item[1] ?? "";
      if (list && (list.tag !== tag || (tag === "ul" && listMark !== kind))) flush();
      list ??= { tag, items: [] };
      listMark = kind;
      list.items.push(options.listItem?.(line, raw) ?? lineToHtml(item[2], line));
      return;
    }
    if (list || comment.length) flush();
    paragraph.push(lineToHtml(raw, line));
  });
  if (code) blocks.push(`<pre><code>${code.lines.map(escapeHtml).join("\n")}</code></pre>`);
  flush();
  return blocks.join("\n");
}
