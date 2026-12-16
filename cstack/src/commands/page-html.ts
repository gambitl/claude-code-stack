// WHY: ADR-ART-A (docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md).
// This command lays out the stored page and the state of the run as one HTML file, and it reads a visual only when it is a regular file.
import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Io } from "../io.js";
import { buildPageHtml } from "../page/html.js";
import type { VisualContent } from "../page/markdown.js";
import { readPage } from "../page/read.js";
import { PAGE_FILE, pageFolder } from "../page/store.js";
import { readPublishRecord } from "../publish/record.js";
import { locateRun } from "../run-locate.js";
import { writeFileAtomic } from "../run-state.js";
import { failWith } from "./errors.js";

const USAGE = "Usage: cstack page html [--run <name>]";
const prefix = "cstack page html: ";

const isKind = (path: string, kind: "file" | "folder"): boolean => {
  try {
    const stat = lstatSync(path);
    return kind === "file" ? stat.isFile() : stat.isDirectory();
  } catch {
    return false;
  }
};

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
    const folder = pageFolder(located.folder);
    const pagePath = join(folder, PAGE_FILE);
    if (!isKind(folder, "folder") || !isKind(pagePath, "file")) {
      io.stderr(`${prefix}no page is stored for the run ${located.run} yet. Store one with cstack page save <file>.\n`);
      return 1;
    }
    const page = readFileSync(pagePath, "utf8");
    const visuals = new Map<string, VisualContent>();
    for (const visual of readPage(page).visuals) {
      const path = join(folder, visual.name);
      let content: VisualContent = { kind: "missing" };
      try {
        if (isKind(path, "file")) {
          if (visual.name.endsWith(".svg")) content = { kind: "svg", bytes: readFileSync(path) };
          else if (visual.name.endsWith(".html")) content = { kind: "sketch", text: readFileSync(path, "utf8") };
        }
      } catch {
        // A visual that disappears while the command runs shows as missing.
      }
      visuals.set(visual.name, content);
    }
    const record = readPublishRecord(located.folder);
    const html = buildPageHtml({ run: located.run, page, state: located.state, visuals, pullRequest: record?.pullRequest });
    const target = join(located.folder, "page.html");
    writeFileAtomic(target, html);
    io.stdout(`${target}\n`);
    return 0;
  } catch (error) {
    return failWith(error, io, prefix);
  }
}
