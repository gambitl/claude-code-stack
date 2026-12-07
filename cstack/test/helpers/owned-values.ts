/** Phrases whose value the settings file owns. */
export const OWNED = [
  "in English",
  "Co-Authored-By",
  "npm test",
  "npm run test",
  "yarn test",
  "pnpm test",
  "vitest run",
  "pytest",
  "go test",
  "cargo test",
  "mvn test",
  "gradle test",
  "make test",
];

/** Every owned phrase, and every "rebase" without "integration", with its line in the text. */
export function ownedValueProblems(text: string, existing?: string): { line: number; message: string }[] {
  const problems: { line: number; message: string }[] = [];
  const rebaseAllowed = /`integration`|\bintegration setting\b/i.test(`${text}\n${existing ?? ""}`);
  text.split("\n").forEach((line, index) => {
    const lower = line.toLowerCase();
    for (const phrase of OWNED) {
      if (lower.includes(phrase.toLowerCase())) {
        problems.push({ line: index + 1, message: `"${phrase}" belongs to the settings file` });
      }
    }
    if (/\brebas\w*/i.test(line) && !rebaseAllowed) {
      problems.push({ line: index + 1, message: `"rebase" without the integration setting` });
    }
  });
  return problems;
}

/** True for the places where the settings own their values. The place is a path from the repository root. */
export function ownedValuesApply(place: string): boolean {
  const parts = place.split("/");
  return (
    (place.startsWith("cstack/guides/resolve-issue/") || place.startsWith("cstack/skills/resolve-issue/")) &&
    !parts.includes("templates") &&
    parts.at(-1) !== "settled-decisions.md"
  );
}
