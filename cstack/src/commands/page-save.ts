// WHY: ADR-ART-A (docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md).
// This command is the only way a page and its visuals reach the run folder, and it checks all of them before it writes one file.
import { lstatSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { withCommitLock } from "../commit-lock.js";
import type { Io } from "../io.js";
import { readPage } from "../page/read.js";
import { pageFolder, storePage } from "../page/store.js";
import { locateRun } from "../run-locate.js";
import { failWith } from "./errors.js";

const USAGE = "Usage: cstack page save <file> [--run <name>]";
const prefix = "cstack page save: ";

/** Checks the page and its visuals, then stores them in `<run folder>/page/`. */
export async function pageSave(args: string[], io: Io, cwd: string = process.cwd(), lockWaitMs: number = 10_000): Promise<number> {
  let run: string | undefined;
  let file: string;
  try {
    const parsed = parseArgs({ args, options: { run: { type: "string" } }, strict: true, allowPositionals: true });
    if (parsed.positionals.length !== 1) throw new Error("cstack page save takes one page file.");
    run = parsed.values.run;
    file = parsed.positionals[0];
  } catch (error) {
    io.stderr(`${prefix}${error instanceof Error ? error.message : String(error)}\n${USAGE}\n`);
    return 2;
  }
  let located: ReturnType<typeof locateRun>;
  try {
    located = locateRun(cwd, run);
  } catch (error) {
    return failWith(error, io, prefix);
  }
  const path = resolve(cwd, file);
  let text: string;
  try {
    if (!statSync(path).isFile()) throw new Error("not a file");
    text = readFileSync(path, "utf8");
  } catch {
    io.stderr(`${prefix}cstack cannot read the page file ${path}.\n`);
    return 1;
  }
  const page = readPage(text);
  const problems = [...page.problems];
  const visuals: { name: string; bytes: Buffer }[] = [];
  for (const visual of page.visuals) {
    const visualPath = join(dirname(path), visual.name);
    let kind: "missing" | "irregular" | "file" = "file";
    try {
      kind = lstatSync(visualPath).isFile() ? "file" : "irregular";
    } catch {
      kind = "missing";
    }
    if (kind === "missing") {
      problems.push({ line: visual.line, rule: `The visual \`${visual.name}\` does not exist next to the page.` });
    } else if (kind === "irregular") {
      problems.push({ line: visual.line, rule: `The visual \`${visual.name}\` is not a regular file. A symbolic link or a folder is refused.` });
    } else {
      try {
        visuals.push({ name: visual.name, bytes: readFileSync(visualPath) });
      } catch {
        problems.push({ line: visual.line, rule: `The visual \`${visual.name}\` does not exist next to the page.` });
      }
    }
  }
  if (problems.length > 0) {
    problems.sort((a, b) => a.line - b.line);
    const lines = problems.map((p) => `line ${p.line}${p.place ? `, ## ${p.place}` : ""}: ${p.rule}\n`).join("");
    io.stderr(`${prefix}cstack refuses the page, so it stored nothing.\n${lines}`);
    return 1;
  }
  const folder = pageFolder(located.folder);
  try {
    if (!lstatSync(folder).isDirectory()) throw new Error("not a folder");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      io.stderr(`${prefix}${folder} is a symbolic link or a file, not a folder, so cstack stored nothing.\n`);
      return 1;
    }
  }
  // WHY: the lock writes its own temporary file with a plain write, and ADR-PVL-B accepts this,
  // because the guards stop mistakes and not an agent that plants a link on purpose.
  const locked = await withCommitLock(join(folder, ".save.lock"), 0, lockWaitMs, () => storePage(folder, text, visuals));
  if (!locked.ok) {
    io.stderr(
      locked.pid === undefined
        ? `${prefix}another cstack page save of this run holds the lock. Run this command again when it ends.\n`
        : `${prefix}another cstack page save of this run is running, in process ${locked.pid}. Run this command again when it ends.\n`,
    );
    return 1;
  }
  io.stdout(`${prefix}stored the page of the run ${located.run} in ${folder}:\n${locked.value.stored.map((name) => `- ${name}\n`).join("")}`);
  for (const name of locked.value.removed) io.stdout(`${prefix}removed ${name}, which the page no longer names.\n`);
  return 0;
}
