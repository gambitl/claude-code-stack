// WHY: the commands that read a run, the page or the settings end the same way when one of them cannot be used. One helper keeps their messages and exit codes the same.
import type { Io } from "../io.js";
import { TargetBranchError } from "../branches.js";
import { RunLocationError } from "../run-locate.js";
import { RunStateError } from "../run-state.js";
import { SettingsError } from "../settings.js";
import { TrackerError } from "../tracker/errors.js";

/** Prints the message of a known error on standard error and returns its exit code. It throws any other error again. */
export function failWith(error: unknown, io: Io, prefix = ""): number {
  if (error instanceof TrackerError || error instanceof RunLocationError || error instanceof RunStateError) {
    io.stderr(`${prefix}${error.message}\n`);
    return error.exitCode;
  }
  if (error instanceof SettingsError || error instanceof TargetBranchError) {
    io.stderr(`${prefix}${error.message}\n`);
    return 3;
  }
  throw error;
}
