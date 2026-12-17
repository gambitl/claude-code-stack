// WHY: the four tracker commands parse the same options, find the same root and end the same way. One file keeps their messages and exit codes equal.
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import type { Io } from "../io.js";
import { COMMANDS, EXIT } from "../manifest.js";
import type { Runner } from "../orca/run.js";
import { NoClientError, TrackerError } from "../tracker/errors.js";
import type { TrackerName } from "../tracker/types.js";

/** What a tracker command needs from the outside. Tests pass a fake runner. */
export interface TrackerDeps {
  cwd: string;
  run: Runner;
  env: Record<string, string | undefined>;
}

const TRACKERS: TrackerName[] = ["jira", "linear", "github", "gitlab"];

export const KEY_HINT = "A key such as #12 must be written in single quotes, as '#12', because the shell reads an unquoted #12 as a comment. You can also write 12, or the link of the issue in single quotes.";

/** The manifest usage line of a tracker command, such as "read". */
export function trackerUsage(word: string): string {
  return (COMMANDS.find((e) => e.usage.startsWith(`cstack tracker ${word} `)) as { usage: string }).usage;
}

/** Prints a usage error with the usage line of the command and returns exit code 2. */
export function usageError(io: Io, word: string, problem: string, hint = ""): number {
  io.stderr(`cstack tracker ${word}: ${problem}\n${hint ? `${hint}\n` : ""}Usage: ${trackerUsage(word)}\n`);
  return EXIT.usage;
}

type TrackerValues<T extends Record<string, { type: "string" | "boolean" }>> = { [K in keyof T]?: T[K]["type"] extends "boolean" ? boolean : string };

/** Reads the command line. A wrong line gives a message for a usage error, not an exception. */
export function parseTrackerArgs<T extends Record<string, { type: "string" | "boolean" }>>(
  args: string[],
  options: T,
): { values: TrackerValues<T>; positionals: string[] } | { problem: string } {
  try {
    const { values, positionals } = parseArgs({ args, options, strict: true, allowPositionals: true });
    return { values: values as TrackerValues<T>, positionals };
  } catch (error) {
    return { problem: error instanceof Error ? error.message : String(error) };
  }
}

/** `--tracker` accepts only the four tracker names. */
export function trackerName(value: string | undefined): TrackerName | undefined | "bad" {
  if (value === undefined) return undefined;
  return (TRACKERS as string[]).includes(value) ? (value as TrackerName) : "bad";
}

/** The repository root, found with git through the runner. When git fails, it is the current folder. */
export async function findRoot(deps: TrackerDeps): Promise<string> {
  const result = await deps.run("git", ["rev-parse", "--show-toplevel"], deps.cwd);
  const top = result.kind === "ok" ? result.stdout.trim() : "";
  return top === "" ? deps.cwd : top;
}

/** A warning goes to standard error and starts with `cstack: `. */
export function warnTo(io: Io): (message: string) => void {
  return (message) => io.stderr(`${message.startsWith("cstack: ") ? "" : "cstack: "}${message}\n`);
}

/** Prints a tracker error with its exit code. Any other error is thrown again. */
export function failTracker(error: unknown, io: Io): number {
  if (error instanceof TrackerError) {
    io.stderr(`cstack: ${error.message}\n`);
    return error.exitCode;
  }
  throw error;
}

/** The template of the file from your own connection, inside the package. It is the same path from `src/` and from `dist/`. */
export function trackerTemplatePath(): string {
  return fileURLToPath(new URL("../../skills/resolve-issue/templates/tracker-file.json", import.meta.url));
}

/** Prints the error of a read or a list. When no client can read, the message ends with what to do next. */
export function failTrackerRead(error: unknown, io: Io, what: "ticket" | "group", group?: unknown): number {
  if (error instanceof NoClientError) {
    const target = what === "ticket" ? "the ticket" : "the tickets of the group";
    const groupText = what === "group" ? ` Add the key "group" with the exact value ${JSON.stringify(group)}, because cstack refuses a list file without it or with another group.` : "";
    const action = `Read ${target} with your own connection. Write ${what === "ticket" ? "it" : "them"} into a file in the format cstack-tracker/1, as the template ${trackerTemplatePath()} shows.${groupText} Then run the same command again with --from-file <file>.`;
    io.stderr(`cstack: ${error.message} ${action}\n`);
    return error.exitCode;
  }
  return failTracker(error, io);
}
