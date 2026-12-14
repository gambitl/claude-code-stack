const TEST_FOLDERS = new Set(["test", "tests", "__tests__", "fixtures", "spec", "specs", "__mocks__", "__snapshots__", "testdata"]);
const TEST_NAME = /(\.(test|spec)|_(test|spec))\.[^.]+$|^test_/;

/** True when the path is the file of the unit's Test line, is under a test folder, or has a test file name. */
export function isTestFile(path: string, testFile: string): boolean {
  const lower = path.toLowerCase();
  if (lower === testFile.toLowerCase()) return true;
  const parts = lower.split("/");
  const name = parts.pop() ?? "";
  return parts.some((p) => TEST_FOLDERS.has(p)) || TEST_NAME.test(name);
}

/** Writes a case name for a message: JSON-escaped, C1 control characters escaped, never cut. */
export function caseName(name: string): string {
  return JSON.stringify(name).replace(/[\u007f-\u009f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

/** The part of a case name after its last " > ", or the whole name when it has none. */
export function caseTitle(name: string): string {
  const i = name.lastIndexOf(" > ");
  return i === -1 ? name : name.slice(i + 3);
}
