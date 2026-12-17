import type { NewTestsRecord, OldTestsRecord } from "../run-state.js";
import { caseName } from "../test-files.js";

export const SECTION_START = "<!-- cstack: checks at the push -->";
export const SECTION_END = "<!-- cstack: end of the checks at the push -->";

/**
 * Writes text as a Markdown code span, so that `@user`, `#12` and `<!--` in a case name do not ping, link or hide anything.
 * The fence of backticks is longer than any run of backticks inside the text.
 */
export function codeSpan(text: string): string {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(longest + 1);
  const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
}

/** The words of a case in the text of the pull request. */
const caseWords = (file: string, name: string): string => `${codeSpan(file)}: ${codeSpan(caseName(name))}`;

/** The most list items that the section shows for one list. GitHub refuses a body of more than 65536 characters. */
export const MAX_LIST_ITEMS = 50;

/** The most characters that the items of one list may take. Case names can be long, so the count of items alone does not keep the body under the limit. */
export const MAX_LIST_CHARS = 8000;

/** Keeps the first items of a list, within both limits, and says how many more there are. */
function capped(items: string[]): string[] {
  const kept: string[] = [];
  let chars = 0;
  for (const item of items.slice(0, MAX_LIST_ITEMS)) {
    if (kept.length > 0 && chars + item.length + 1 > MAX_LIST_CHARS) break;
    kept.push(item);
    chars += item.length + 1;
  }
  if (kept.length === items.length) return items;
  return [...kept, `- ${items.length - kept.length} more cases are not listed here. \`cstack publish\` prints all of them.`];
}

/** `in <version>`, or the same with the snapshot that made the test file run. */
const inVersion = (c: { version: string; snapshot?: string }) => (c.snapshot === undefined ? `in ${c.version}` : `with its snapshot ${codeSpan(c.snapshot)} in ${c.version}`);

function newTestsPart(record: NewTestsRecord): string {
  if (record.result === "no new behaviour") {
    return `This check did not run, because the run state says that this ticket adds no new behaviour: ${record.reason ?? ""}`;
  }
  if (record.result === "not run") return "This check did not run, because `.cstack/settings.json` has no `testCommands`.";
  if (record.result === "no test file") return "This branch adds or changes no test file, so this check had nothing to run.";
  if (record.result === "stopped") return `This check stopped, because ${record.reason ?? "of an error"}.`;
  const list = (intro: string, lines: string[]) => (lines.length === 0 ? [] : [`${intro}\n${capped(lines).join("\n")}`]);
  const each = (pick: (r: NewTestsRecord["runs"][number]) => string[]) => record.runs.flatMap((r) => pick(r).map((c) => `- ${caseWords(r.file, c)}.`));
  const others = record.runs.filter((r) => r.otherPassing > 0).map((r) => `- ${codeSpan(r.file)}: ${r.otherPassing} other cases of this changed file.`);
  const parts = [
    ...list("These cases fail on the old code on an assertion, so they prove the change:", each((r) => r.assertion)),
    ...list("These cases fail on the old code with an error, for example because the code they need does not exist yet:", each((r) => r.error)),
    ...list("These new or changed cases pass on the old code, so they prove no change:", [...each((r) => r.passing), ...others]),
  ];
  return parts.join("\n\n");
}

function oldTestsPart(record: OldTestsRecord): string {
  const failing = record.runs.flatMap((r) => r.failedTwice.map((c) => `- ${caseWords(r.file, c)}, ${inVersion(r)}.`));
  const unstable = record.runs.flatMap((r) => r.unstable.map((c) => `- ${caseWords(r.file, c)}, ${inVersion(r)}.`));
  const parts: string[] = [];
  if (failing.length > 0) parts.push(`These old cases fail on the new code. They report a change of behaviour, and they do not block the push:\n${capped(failing).join("\n")}`);
  if (record.result === "nothing to check") parts.push("No old test changed, so there was nothing to check.");
  else if (record.result === "stopped") parts.push(`This check stopped, because ${record.reason ?? "of an error"}.`);
  else if (failing.length === 0 && unstable.length === 0) parts.push("The old version of each test that this branch changed or deleted ran on the final code, and no case fails.");
  if (unstable.length > 0) parts.push(`These cases failed once and then passed, so they look unstable:\n${capped(unstable).join("\n")}`);
  return parts.join("\n\n");
}

/** The sentence that keeps the section true when `cstack publish` committed the copy of the page after the checks. */
export const COPY_COMMIT_LINE = "After these checks, `cstack publish` committed the copy of the page of the run. The pushed commit only adds or changes that copy.";

/** The section of the pull request that tells the result of the checks of the push, with the line of the integration and end-to-end tests when there is one. */
export function checksSection(newTests: NewTestsRecord, oldTests: OldTestsRecord, endToEndLine = "", copyCommitted = false): string {
  return [
    SECTION_START,
    "## Checks at the push",
    "",
    `Before the push, \`cstack publish\` ran two checks on commit ${newTests.commit.slice(0, 7)}.`,
    "",
    "### New and changed tests on the old code",
    "",
    newTestsPart(newTests),
    "",
    "### Old tests on the new code",
    "",
    oldTestsPart(oldTests),
    ...(endToEndLine === "" ? [] : ["", endToEndLine]),
    ...(copyCommitted ? ["", COPY_COMMIT_LINE] : []),
    SECTION_END,
  ].join("\n");
}

/** Puts the section into a body: it replaces the marked text, or goes at the end. */
export function withSection(body: string, section: string): string {
  const start = body.indexOf(SECTION_START);
  const end = body.indexOf(SECTION_END);
  if (start !== -1 && end > start) return body.slice(0, start) + section + body.slice(end + SECTION_END.length);
  return `${body.replace(/\n+$/, "")}\n\n${section}`;
}
