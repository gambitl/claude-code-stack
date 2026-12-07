const RESERVED = /(^|\.)(example\.(com|org|net)|example|test|invalid|localhost)$/i;
const ALLOWED_HOSTS = new Set(["github.com", "gitlab.com", "api.github.com"]);

function reserved(host: string): boolean {
  return RESERVED.test(host) || ALLOWED_HOSTS.has(host.toLowerCase());
}

const RESERVED_NAMES = new Set(["user", "someone", "runner"]);

/** Lists the paths under /Users/ or /home/, also in their dashed form, whose name is not a reserved sample name. */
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

/** The folders whose files must use the sample names user, someone or runner. */
export const SAMPLE_NAME_FOLDERS = ["docs/plans", "docs/retros"];

/** Reports each home path of a text whose name is not a sample name, with its line. */
export function homePathProblems(text: string): { line: number; message: string }[] {
  return text.split("\n").flatMap((lineText, index) =>
    findHomePaths(lineText).map((path) => ({
      line: index + 1,
      message: `home path ${path} does not use the sample name user, someone or runner`,
    })),
  );
}

/** Tells whether the place is a file under one of the SAMPLE_NAME_FOLDERS. */
export function sampleNamesApply(place: string): boolean {
  return SAMPLE_NAME_FOLDERS.some((folder) => place.startsWith(`${folder}/`));
}

/** Lists what a fixture text holds that must not be public. */
export function findPrivateText(text: string): string[] {
  const found: string[] = [];
  for (const path of findHomePaths(text)) found.push(`home path ${path}`);
  for (const m of text.matchAll(/[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g)) {
    if (!RESERVED.test(m[1])) found.push(`email ${m[0]}`);
  }
  for (const m of text.matchAll(/https?:\/\/([A-Za-z0-9.-]+)/g)) {
    if (!reserved(m[1])) found.push(`host ${m[1]}`);
  }
  return found;
}
