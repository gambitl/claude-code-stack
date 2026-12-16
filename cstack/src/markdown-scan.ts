export interface MarkdownProblem {
  line: number;
  rule: string;
}

export interface MarkdownHeading {
  level: number;
  line: number;
  text: string;
}

export interface Scanned {
  headings: MarkdownHeading[];
  // Lines of HTML comments (1-based). Fenced lines are not in this set, because they are content.
  comments: Set<number>;
  // Lines of code fences (1-based), with the lines that open and close them.
  fenced: Set<number>;
  problems: MarkdownProblem[];
}

export function scan(lines: string[]): Scanned {
  const headings: MarkdownHeading[] = [];
  const comments = new Set<number>();
  const fenced = new Set<number>();
  const problems: MarkdownProblem[] = [];
  let fence: { char: string; size: number; line: number } | undefined;
  let inComment = false;

  lines.forEach((text, index) => {
    const line = index + 1;
    if (fence) {
      fenced.add(line);
      const close = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(text);
      if (close && close[1][0] === fence.char && close[1].length >= fence.size) fence = undefined;
      return;
    }
    if (inComment) {
      comments.add(line);
      if (text.includes("-->")) inComment = false;
      return;
    }
    const open = /^ {0,3}(`{3,}|~{3,})/.exec(text);
    if (open) {
      fenced.add(line);
      fence = { char: open[1][0], size: open[1].length, line };
      return;
    }
    if (text.trimStart().startsWith("<!--")) {
      comments.add(line);
      if (!text.includes("-->", text.indexOf("<!--") + 4)) inComment = true;
      return;
    }
    const heading = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/.exec(text);
    if (heading) {
      const title = (heading[2] ?? "").replace(/(?:^|[ \t]+)#+$/, "").trim();
      headings.push({ level: heading[1].length, line, text: title });
    }
  });

  if (fence) {
    problems.push({
      line: fence.line,
      rule: "A code fence opened here is never closed. Close it with the same fence characters.",
    });
  }
  return { headings, comments, fenced, problems };
}
