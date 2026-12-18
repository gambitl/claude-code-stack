const RESERVED_NAMES = new Set(["user", "someone", "runner"]);

/**
 * Lists the paths under /Users/ or /home/, also in their dashed form, whose name is not a reserved sample name.
 * The public text test of the repository and `cstack publish` use this one rule.
 */
export function findHomePaths(text: string): string[] {
  const found: string[] = [];
  const rule = /\/(?:Users|home)\/([A-Za-z0-9_](?:[A-Za-z0-9._-]*[A-Za-z0-9_-])?)(?:\/[^\s"'<>]*)?/g;
  for (const m of text.matchAll(rule)) {
    if (!RESERVED_NAMES.has(m[1])) found.push(m[0]);
  }
  // The dashed form, as in the name Claude Code gives to a project folder. It must start a word.
  const dashed = /(?<![A-Za-z0-9-])-(?:Users|home)-([A-Za-z0-9_]+)(?:-[^\s"'<>]*)?/g;
  for (const m of text.matchAll(dashed)) {
    if (!RESERVED_NAMES.has(m[1])) found.push(m[0]);
  }
  return found;
}
