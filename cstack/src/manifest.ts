/** The single list of cstack commands. Every other file refers to it. */

export const EXIT = {
  /** The command did its job. */
  ok: 0,
  /** Refused: a rule that cstack enforces said no. A crash also exits with 1. */
  refused: 1,
  /** Usage error: the command line is wrong. */
  usage: 2,
  /** Invalid input: the plan file, the settings file or the run state cannot be used. */
  invalidInput: 3,
  /** Missing tool: a tool that the command needs is not installed or not logged in. */
  missingTool: 4,
  /** A tool that cstack ran failed for a reason outside cstack's rules. */
  toolFailed: 5,
} as const;

export interface CommandEntry {
  /** The usage line, starting with `cstack`. */
  usage: string;
  summary: string;
  /** The flags in long form. */
  flags: string[];
  /** Exit codes with their meaning. */
  exitCodes: Record<number, string>;
  /** The file under `cstack/src/commands/` that implements the command. */
  file: string;
  /** The ticket, or the tickets, that build the command. */
  ticket: number | number[];
  built: boolean;
  /** Flags of a built command that are not built yet, with the ticket that builds each. */
  notBuiltFlags?: Record<string, number | number[]>;
}

const OK = "The command did its job.";
const REFUSED = "Refused: a rule said no, and the message names it.";
const USAGE = "Usage error: the command line is wrong.";
const INVALID = "Invalid input: the plan file, the settings file or the run state cannot be used.";
const NO_TOOL = "Missing tool: a tool that the command needs is not installed or not logged in.";
const TOOL_FAILED = "A tool that cstack ran failed.";
const PLAN = "--plan";

function planCommand(
  entry: Omit<CommandEntry, "flags" | "built"> & { flags?: string[]; built?: boolean },
): CommandEntry {
  return { ...entry, flags: [...(entry.flags ?? []), PLAN], built: entry.built ?? false };
}

export const COMMANDS: CommandEntry[] = [
  {
    usage: "cstack doctor",
    summary: "Check that the machine has what cstack needs.",
    flags: [],
    exitCodes: { 0: "Every required item is present.", 1: "A required item is missing.", 2: USAGE },
    file: "doctor.ts",
    ticket: 10,
    built: true,
  },
  {
    usage: "cstack guide <phase> [--skill <name>]",
    summary: "Print a phase guide of the installed version.",
    flags: ["--skill"],
    exitCodes: { 0: OK, 1: "The skill or the phase is unknown.", 2: USAGE, 3: "A guide opens a block of mandatory steps that never closes." },
    file: "guide.ts",
    ticket: 9,
    built: true,
  },
  {
    usage: "cstack measure <plan file> [--home <folder>]",
    summary: "Print the tokens and the waiting time of one run.",
    flags: ["--home"],
    exitCodes: { 0: OK, 1: "The plan file cannot be used, a moment is missing or the numbers are incomplete.", 2: USAGE },
    file: "measure.ts",
    ticket: 11,
    built: true,
  },
  {
    usage: "cstack audit <plan file> [--home <folder>] [--guides <folder>]",
    summary: "Say which phases, required commands and helper checks of one run were done, skipped or done out of order.",
    flags: ["--home", "--guides"],
    exitCodes: {
      0: "Every phase that is over, with its required commands and helper checks, was done.",
      1: "A phase that is over, one of its commands or one of its helper checks was skipped or done out of order, a session file could not be read, no session file holds the close of the ticket phase, or the run needs the guides of another version.",
      2: USAGE,
      3: "The plan file, the run state, a guide, the settings file or the session files cannot be used.",
      5: "git cannot list the worktrees of the repository.",
    },
    file: "audit.ts",
    ticket: 89,
    built: true,
  },
  {
    usage: "cstack skills install [--adopt <name>]... [--add-permission]",
    summary: "Install the skills that this version ships.",
    flags: ["--adopt", "--add-permission"],
    exitCodes: {
      0: "Every shipped skill is in place.",
      1: "A skill was skipped, the user is root or a backup copy already exists.",
      2: USAGE,
      3: "The settings file cannot be edited, so nothing was changed.",
    },
    file: "skills.ts",
    ticket: 9,
    built: true,
  },
  planCommand({
    usage: "cstack next [--done <phase>] [--phase <phase>] [--plan <file>] [--new]",
    summary: "Print the guide of the next phase and record that it started.",
    flags: ["--done", "--phase", "--new"],
    exitCodes: { 0: OK, 1: REFUSED, 2: USAGE, 3: INVALID },
    file: "next.ts",
    ticket: 15,
    built: true,
  }),
  planCommand({
    usage: "cstack plan status [--plan <file>] [--json]",
    summary: "Print the status of each unit, taken from the commits.",
    flags: ["--json"],
    exitCodes: { 0: OK, 1: "Git and the plan disagree: a commit names a unit that the plan does not have, or a unit commit changes a file outside its Files.", 2: USAGE, 3: INVALID },
    file: "plan-status.ts",
    ticket: 16,
    built: true,
  }),
  planCommand({
    usage: "cstack plan section <name> [--plan <file>]",
    summary: "Print exactly one section of the plan file.",
    exitCodes: { 0: OK, 2: "No heading matches the name.", 3: "Two headings match, or the plan file is invalid." },
    file: "plan-section.ts",
    ticket: 16,
    built: true,
  }),
  {
    usage: "cstack hook pre-tool-use",
    summary: "Answer Claude Code before a tool call during a run.",
    flags: [],
    exitCodes: {
      0: "The command answered, or there is no run and nothing to answer.",
      2: USAGE,
    },
    file: "hook-pre-tool-use.ts",
    ticket: 145,
    built: true,
  },
  planCommand({
    usage: "cstack report submit <kind> [--plan <file>]",
    summary: "Check and save the report of the executor or of the independent reviewer.",
    exitCodes: { 0: OK, 1: REFUSED, 2: USAGE, 3: INVALID },
    file: "report-submit.ts",
    ticket: 16,
    built: true,
  }),
  {
    ...planCommand({
      usage: "cstack unit order [--json]",
      summary: "Print the units in the order they run.",
      flags: ["--json"],
      exitCodes: { 0: OK, 1: "The Depends on lines form a cycle.", 2: USAGE, 3: INVALID },
      file: "unit-order.ts",
      ticket: 18,
    }),
    built: true,
  },
  planCommand({
    built: true,
    usage: "cstack unit red <n> [--timeout <minutes>]",
    summary: "Run the test of a unit, require a failure and save the run.",
    flags: ["--timeout"],
    exitCodes: {
      0: OK,
      1: "The test passes, a case that the unit names does not fail or ends with an error, the unit has no test, its test file cannot be used, a file of the unit that is not a test changed before the run, or a marker of the run says that a patch may still be on the files.",
      2: USAGE,
      3: INVALID,
      5: "The test command cannot start, runs past the timeout, git cannot read the status of the unit's files, or cstack cannot write the note into the plan file.",
    },
    file: "unit-red.ts",
    ticket: 17,
  }),
  planCommand({
    built: true,
    usage: "cstack unit green <n> [--timeout <minutes>]",
    summary: "Run the test of a unit, require success and save the run.",
    flags: ["--timeout"],
    exitCodes: {
      0: OK,
      1: "No failing run is saved, the test command changed since it, a changed code file is older than the latest failing run, the test still fails, a named case does not pass or was not seen failing in the saved failing run, the failing run kept no usable copy of the test, a test that changed after it passes without the code or has a named case that does not fail without it, the test of the failing run does not pass with the code, another unit commit holds the lock, or a marker of the run says that a patch may still be on the files.",
      2: USAGE,
      3: INVALID,
      5: "The test command cannot start, runs past the timeout, git cannot read the status of the unit's files, cstack cannot build or apply the patch of an extra run, or cstack cannot write the note into the plan file.",
      6: "The files of the unit do not match their state before an extra run, after cstack removed its patch. Put them back with `cstack marker fix` before anything else.",
    },
    file: "unit-green.ts",
    ticket: 17,
  }),
  planCommand({
    built: true,
    usage: "cstack unit break <n> --criterion <k> --patch <file> [--timeout <minutes>]",
    summary: "Break the rule of a negative test with a patch, require that test to fail, and put the files back.",
    flags: ["--criterion", "--patch", "--timeout"],
    exitCodes: {
      0: OK,
      1: "The unit does not name the criterion, its passing run is missing, older than its failing run or without the hash of its files, its files differ from the passing run, a marker of the run says that a patch may still be on the files, the patch cannot be used, the lock does not come, or the named case does not fail under the patch.",
      2: USAGE,
      3: "Invalid input: the plan file, the settings file or the run state cannot be used, or the settings declare no per-case report.",
      5: "The test command cannot start or runs past the timeout.",
      6: "The files of the unit do not match the passing run after cstack removed the patch. Put them back with `cstack marker fix` before anything else.",
    },
    file: "unit-break.ts",
    ticket: 101,
  }),
  {
    ...planCommand({
      usage: "cstack unit commit <n> [--message <subject>]",
      flags: ["--message"],
      summary: "Commit the files of a unit with its message and trailer.",
      exitCodes: { 0: OK, 1: `${REFUSED} For example, a file of the unit differs from its saved passing run.`, 2: USAGE, 3: INVALID, 5: "git commit failed, for example because of a commit hook." },
      file: "unit-commit.ts",
      ticket: 18,
    }),
    built: true,
  },
  planCommand({
    usage: "cstack marker fix",
    summary: "Put back the files of each leftover marker of the run, then remove the marker.",
    exitCodes: {
      0: OK,
      1: "A marker belongs to another worktree that still exists, its process still runs, a file cannot be put back safely, or another process holds the commit lock. The message names the marker.",
      2: USAGE,
      3: INVALID,
    },
    file: "marker-fix.ts",
    ticket: 176,
    built: true,
  }),
  planCommand({
    usage: "cstack publish [--timeout <minutes>] [--poll <seconds>] [--grace <seconds>] [--checks-only]",
    summary: "Push once, open the pull request and wait for its checks.",
    flags: ["--timeout", "--poll", "--grace", "--checks-only"],
    exitCodes: {
      0: OK,
      1: "Refused before any push. For example, a rule is broken, or no new or changed test fails on the old code and the plan has no `No new behaviour:` line.",
      2: USAGE,
      3: "Invalid input: the plan file, the settings file or the run state cannot be used, or a test needs checking and the settings declare no per-case report.",
      4: NO_TOOL,
      5: "A tool that cstack ran failed, such as a push, a forge call or a git command after the integration and end-to-end tests, or a test file could not run in a check. When the files are not back after a check, the marker stays, and you put the files back with `cstack marker fix` before anything else. After a push, it can also mean that the section of the checks in the pull request could not be updated.",
      6: "A check failed on the pushed commit.",
      7: "Checks still run at the timeout.",
      8: "The update onto the target branch conflicts. The branch was put back as it was.",
    },
    file: "publish.ts",
    ticket: 20,
    built: true,
  }),
  {
    usage: "cstack tracker read <key> [--tracker <name>] [--from-file <path>]",
    summary: "Print one ticket as JSON.",
    flags: ["--tracker", "--from-file"],
    exitCodes: { 0: OK, 1: REFUSED, 2: USAGE, 3: INVALID, 4: NO_TOOL, 5: TOOL_FAILED },
    file: "tracker-read.ts",
    ticket: [25, 26],
    built: true,
  },
  {
    usage: "cstack tracker list (--milestone <name> | --epic <key>) [--ready] [--tracker <name>] [--from-file <path>]",
    summary: "Print the tickets of a group with their states and blockers.",
    flags: ["--milestone", "--epic", "--ready", "--tracker", "--from-file"],
    exitCodes: { 0: OK, 1: REFUSED, 2: USAGE, 3: INVALID, 4: NO_TOOL, 5: TOOL_FAILED },
    file: "tracker-list.ts",
    ticket: [25, 26],
    built: true,
  },
  {
    usage: "cstack tracker move <key> --to <state name> [--tracker <name>]",
    summary: "Move a ticket to a state.",
    flags: ["--to", "--tracker"],
    exitCodes: { 0: OK, 1: REFUSED, 2: USAGE, 3: INVALID, 4: NO_TOOL, 5: TOOL_FAILED },
    file: "tracker-move.ts",
    ticket: [25, 26],
    built: true,
  },
  {
    usage: "cstack tracker comment <key> --body-file <path> [--tracker <name>] [--after-publish] [--plan <file>]",
    summary: "Add a comment to a ticket, or keep it for cstack publish to post once the checks are green.",
    flags: ["--body-file", "--tracker", "--after-publish", "--plan"],
    exitCodes: { 0: OK, 1: REFUSED, 2: USAGE, 3: INVALID, 4: NO_TOOL, 5: TOOL_FAILED },
    file: "tracker-comment.ts",
    ticket: [25, 26, 168],
    built: true,
  },
];

/** The command words of an entry: its usage words, without `cstack`, before the first `<`, `[` or `(`. */
export function commandWords(entry: CommandEntry): string[] {
  const words: string[] = [];
  for (const token of entry.usage.split(/\s+/).slice(1)) {
    if (token.startsWith("<") || token.startsWith("[") || token.startsWith("(") || token.startsWith("-")) break;
    words.push(token);
  }
  return words;
}

export type MentionMatch =
  | { ok: true; entry: CommandEntry }
  | { ok: false; reason: string };

/**
 * Match what follows `cstack ` in a mention, for example `unit red 3 --timeout 5`.
 * The words are the tokens before the first token that starts with `-`.
 * The flags are the tokens that start with `-`, cut at the first `=`.
 */
export function matchMention(text: string, entries: CommandEntry[] = COMMANDS): MentionMatch {
  const tokens = text.trim().split(/\s+/).filter((t) => t !== "");
  const firstFlag = tokens.findIndex((t) => t.startsWith("-"));
  const words = firstFlag === -1 ? tokens : tokens.slice(0, firstFlag);
  const flags = tokens.filter((t) => t.startsWith("-")).map((t) => t.split("=")[0]);

  let best: CommandEntry | undefined;
  let bestLength = 0;
  for (const entry of entries) {
    const fixed = commandWords(entry);
    if (fixed.length > words.length || fixed.length <= bestLength) continue;
    if (fixed.every((w, i) => words[i] === w)) {
      best = entry;
      bestLength = fixed.length;
    }
  }
  if (best === undefined) return { ok: false, reason: `no command starts with "cstack ${words.join(" ")}"` };
  for (const flag of flags) {
    if (!best.flags.includes(flag)) {
      return { ok: false, reason: `"${flag}" is not a flag of "cstack ${commandWords(best).join(" ")}"` };
    }
  }
  return { ok: true, entry: best };
}

/** The tickets as a phrase and the verb that agrees with them, for example `Tickets #25 and #26 build it.` */
function builtBy(tickets: number[]): string {
  const unique = [...new Set(tickets)].sort((a, b) => a - b).map((n) => `#${n}`);
  if (unique.length === 1) return `Ticket ${unique[0]} builds it.`;
  const last = unique[unique.length - 1];
  return `Tickets ${unique.slice(0, -1).join(", ")} and ${last} build it.`;
}

/**
 * The message that refuses a command or a flag that the list holds but that is not built.
 * It names every ticket that builds it. It is undefined when the arguments are built.
 */
export function unbuiltRefusal(args: string[], entries: CommandEntry[] = COMMANDS): string | undefined {
  const firstFlag = args.findIndex((t) => t.startsWith("-"));
  const words = firstFlag === -1 ? args : args.slice(0, firstFlag);
  let best: CommandEntry | undefined;
  let bestLength = 0;
  for (const entry of entries) {
    const fixed = commandWords(entry);
    if (fixed.length > words.length || fixed.length <= bestLength) continue;
    if (fixed.every((w, i) => words[i] === w)) {
      best = entry;
      bestLength = fixed.length;
    }
  }
  if (best === undefined) {
    // No entry matches fully. When the first word belongs only to unbuilt entries, name all their tickets.
    const group = words.length === 0 ? [] : entries.filter((e) => commandWords(e)[0] === words[0]);
    if (group.length === 0 || group.some((e) => e.built)) return undefined;
    const tickets = group.flatMap((e) => [e.ticket, ...Object.values(e.notBuiltFlags ?? {})].flat());
    return `cstack ${words[0]} is not built in this version yet. ${builtBy(tickets)}`;
  }
  const name = `cstack ${commandWords(best).join(" ")}`;
  if (!best.built) return `${name} is not built in this version yet. ${builtBy([best.ticket].flat())}`;
  for (const arg of args.filter((t) => t.startsWith("-")).map((t) => t.split("=")[0])) {
    const ticket = best.notBuiltFlags?.[arg];
    if (ticket !== undefined) return `${arg} of ${name} is not built in this version yet. ${builtBy([ticket].flat())}`;
  }
  return undefined;
}
