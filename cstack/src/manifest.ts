/** The single list of cstack commands. Every other file refers to it. */

export const EXIT = {
  /** The command did its job. */
  ok: 0,
  /** Refused: a rule that cstack enforces said no. A crash also exits with 1. */
  refused: 1,
  /** Usage error: the command line is wrong. */
  usage: 2,
  /** Invalid input: the page, the settings file or the run state cannot be used. */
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
const INVALID = "Invalid input: the page, the settings file or the run state cannot be used.";
const NO_TOOL = "Missing tool: a tool that the command needs is not installed or not logged in.";
const TOOL_FAILED = "A tool that cstack ran failed.";
const RUN = "--run";

function runCommand(
  entry: Omit<CommandEntry, "flags" | "built"> & { flags?: string[]; built?: boolean },
): CommandEntry {
  return { ...entry, flags: [...(entry.flags ?? []), RUN], built: entry.built ?? false };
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
    exitCodes: { 0: OK, 1: "The skill or the phase is unknown.", 2: USAGE },
    file: "guide.ts",
    ticket: 9,
    built: true,
  },
  {
    usage: "cstack measure --run <name> [--home <folder>]",
    summary: "Print the tokens and the waiting time of one run.",
    flags: ["--run", "--home"],
    exitCodes: { 0: OK, 1: "The run cannot be found or read, a phase end is missing or the numbers are incomplete.", 2: USAGE },
    file: "measure.ts",
    ticket: 11,
    built: true,
  },
  {
    usage: "cstack skills install [--adopt <name>]... [--add-permission]",
    summary: "Install the skills that this version ships.",
    flags: ["--adopt", "--add-permission"],
    exitCodes: {
      0: "Every shipped skill is in place.",
      1: "A skill was skipped, the user is root, the system is native Windows or a backup copy already exists.",
      2: USAGE,
      3: "The settings file cannot be edited, so nothing was changed.",
    },
    file: "skills.ts",
    ticket: 9,
    built: true,
  },
  runCommand({
    usage: "cstack next [--done <phase>] [--phase <phase>] [--run <name>] [--target <branch>] [--new]",
    summary: "Print the guide of the next phase and record that it started.",
    flags: ["--done", "--phase", "--target", "--new"],
    exitCodes: { 0: OK, 1: REFUSED, 2: USAGE, 3: INVALID },
    file: "next.ts",
    ticket: 15,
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
  runCommand({
    usage: "cstack report submit <kind> [--moment <moment>] [--topic <topic>] [--run <name>]",
    summary: 'Check and save a report, or record a verdict, a stop, an answer or the line "no new behaviour" in the run state.',
    flags: ["--moment", "--topic"],
    exitCodes: { 0: OK, 1: REFUSED, 2: USAGE, 3: INVALID },
    file: "report-submit.ts",
    ticket: [16, 254],
    built: true,
  }),
  runCommand({
    usage: "cstack marker fix [--run <name>]",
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
  runCommand({
    usage: "cstack page save <file> [--run <name>]",
    summary: "Check the page of the run and its visuals, and store them in the run folder.",
    exitCodes: {
      0: OK,
      1: "Refused: the page or a visual is badly written, missing or not a regular file, the page folder of the run is not a folder, or another save of the run holds the lock. The message names each problem.",
      2: USAGE,
      3: INVALID,
    },
    file: "page-save.ts",
    ticket: 253,
    built: true,
  }),
  runCommand({
    usage: "cstack page html [--run <name>]",
    summary: "Lay out the stored page of the run, its visuals and the state of the run as one HTML file, and print its path.",
    exitCodes: {
      0: OK,
      1: "Refused: no page is stored for the run yet. The message names cstack page save.",
      2: USAGE,
      3: INVALID,
    },
    file: "page-html.ts",
    ticket: 255,
    built: true,
  }),
  runCommand({
    usage: "cstack publish [--timeout <minutes>] [--poll <seconds>] [--grace <seconds>] [--checks-only] [--run <name>]",
    summary: "Push once, open the pull request and wait for its checks.",
    flags: ["--timeout", "--poll", "--grace", "--checks-only"],
    exitCodes: {
      0: OK,
      1: "Refused before any push. For example, a rule is broken, or no new or changed test fails on the old code and the run state does not record the line \"no new behaviour\".",
      2: USAGE,
      3: "Invalid input: the settings file or the run state cannot be used, or a test needs checking and the settings declare no per-case report.",
      4: NO_TOOL,
      5: "A tool that cstack ran failed. It can be a push, a forge call, a git command that reads `HEAD` or updates the branch, a git command of a check, or a git command after the integration and end-to-end tests. It can also be a test file that could not run in a check, or test files that are not back after a check. When the files are not back after a check, the marker stays, and you put the files back with `cstack marker fix` before anything else. After a push, it can also be a section of the checks in the pull request that could not be updated, or a waiting comment that could not be posted.",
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
    usage: "cstack tracker comment <key> --body-file <path> [--tracker <name>] [--after-publish] [--run <name>]",
    summary: "Add a comment to a ticket, or keep it for cstack publish to post once the checks are green.",
    flags: ["--body-file", "--tracker", "--after-publish", "--run"],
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
 * Match what follows `cstack ` in a mention, for example `report submit done --run x`.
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
