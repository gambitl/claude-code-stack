import { matchMention } from "../../src/manifest.js";

export interface Mention {
  file: string;
  line: number;
  text: string;
}

/** The text after each `cstack <word>` found in inline code and fenced code blocks. */
export function extractMentions(content: string, file: string): Mention[] {
  const found: Mention[] = [];
  let fence: { char: string; length: number } | undefined;
  const scan = (code: string, line: number) => {
    for (const m of code.matchAll(/(?<![\w./<>-])cstack (?=[a-z0-9][a-z0-9-]*)/g)) {
      const rest = code.slice(m.index + m[0].length);
      const end = rest.search(/[|;&>)]| #/);
      found.push({ file, line, text: (end === -1 ? rest : rest.slice(0, end)).trim() });
    }
  };
  content.split("\n").forEach((text, index) => {
    const line = index + 1;
    const open = /^\s*(`{3,}|~{3,})/.exec(text);
    if (fence !== undefined) {
      if (open && open[1][0] === fence.char && open[1].length >= fence.length) fence = undefined;
      else scan(text, line);
      return;
    }
    if (open) {
      fence = { char: open[1][0], length: open[1].length };
      return;
    }
    for (const span of text.matchAll(/`([^`]+)`/g)) scan(span[1], line);
  });
  return found;
}

/** Every mention in the text that matches no command, with its line. */
export function mentionProblems(text: string): { line: number; message: string }[] {
  const problems: { line: number; message: string }[] = [];
  for (const mention of extractMentions(text, "")) {
    const result = matchMention(mention.text);
    if (!result.ok) problems.push({ line: mention.line, message: `cstack ${mention.text} (${result.reason})` });
  }
  return problems;
}

/** The scan applies to every file under the skills and the guides of the package. */
export function mentionScanApplies(place: string): boolean {
  return place.startsWith("cstack/skills/") || place.startsWith("cstack/guides/");
}
