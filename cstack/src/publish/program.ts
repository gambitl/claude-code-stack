import { spawnSync } from "node:child_process";
import { MAX_OUTPUT_BYTES, type Runner } from "../orca/run.js";

// WHY: every git, gh, glab and ssh call of `cstack publish` goes through this one
// function, and it never starts a shell. Ticket #24 can then switch all of them onto
// the common program runner by changing only this file.
export type ProgramOptions = { cwd: string; env?: NodeJS.ProcessEnv; maxBuffer?: number };

export interface ProgramResult {
  ok: boolean;
  code: number | undefined;
  stdout: string;
  stderr: string;
  missing: boolean;
}

export function runProgram(
  command: string,
  args: string[],
  options: ProgramOptions,
): ProgramResult {
  const r = spawnSync(command, args, { cwd: options.cwd, env: options.env, encoding: "utf8", maxBuffer: options.maxBuffer });
  const missing = (r.error as NodeJS.ErrnoException | undefined)?.code === "ENOENT";
  return {
    ok: r.status === 0,
    code: r.status ?? undefined,
    stdout: r.stdout ?? "",
    stderr: r.stderr ?? "",
    missing,
  };
}

/** Turns `runProgram()` with a given environment into the async runner that the tracker clients take. */
export const programRunner =
  (env: NodeJS.ProcessEnv | undefined, root: string): Runner =>
  async (command, args, cwd) => {
    const r = runProgram(command, args, { cwd: cwd ?? root, env, maxBuffer: MAX_OUTPUT_BYTES });
    if (r.missing) return { kind: "missing" };
    if (r.ok) return { kind: "ok", stdout: r.stdout, stderr: r.stderr };
    return { kind: "failed", exitCode: r.code ?? 1, stdout: r.stdout, stderr: r.stderr };
  };
