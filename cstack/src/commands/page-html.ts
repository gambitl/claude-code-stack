// WHY: ADR-ART-A (docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md).
// This command lays out the stored page and the state of the run as one HTML file, and it reads a visual only when it is a regular file.
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Io } from "../io.js";
import { buildRunHtml } from "../page/run-html.js";
import { readStoredPage } from "../page/store.js";
import { readPublishRecord } from "../publish/record.js";
import { locateRun } from "../run-locate.js";
import { writeFileAtomic } from "../run-state.js";
import { failWith } from "./errors.js";

const USAGE = "Usage: cstack page html [--run <name>]";
const prefix = "cstack page html: ";

/** Writes `<run folder>/page.html` from the stored page, its visuals and the state of the run, and prints its path. */
export async function pageHtml(args: string[], io: Io, cwd: string = process.cwd()): Promise<number> {
  let run: string | undefined;
  try {
    const parsed = parseArgs({ args, options: { run: { type: "string" } }, strict: true, allowPositionals: true });
    if (parsed.positionals.length > 0) throw new Error("cstack page html takes no argument.");
    run = parsed.values.run;
  } catch (error) {
    io.stderr(`${prefix}${error instanceof Error ? error.message : String(error)}\n${USAGE}\n`);
    return 2;
  }
  try {
    const located = locateRun(cwd, run);
    const page = readStoredPage(located.folder);
    if (page === undefined) {
      io.stderr(`${prefix}no page is stored for the run ${located.run} yet. Store one with cstack page save <file>.\n`);
      return 1;
    }
    const record = readPublishRecord(located.folder);
    const html = buildRunHtml({ run: located.run, runFolder: located.folder, page, state: located.state, pullRequest: record?.pullRequest });
    const target = join(located.folder, "page.html");
    writeFileAtomic(target, html);
    io.stdout(`${target}\n`);
    return 0;
  } catch (error) {
    return failWith(error, io, prefix);
  }
}
