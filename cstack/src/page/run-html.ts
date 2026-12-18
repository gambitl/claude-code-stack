// WHY: ADR-ART-A (docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md).
// `cstack page html` and `cstack publish` both lay out the page of a run, so they share this one reader of the visuals and this one call of the layout.
import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildPageHtml } from "./html.js";
import type { VisualContent } from "./markdown.js";
import { readPage } from "./read.js";
import { pageFolder } from "./store.js";

const isFile = (path: string): boolean => {
  try {
    return lstatSync(path).isFile();
  } catch {
    return false;
  }
};

/** Reads each visual that the page names. A visual is read only when it is a regular file, and a visual that cannot be read shows as missing. */
export function readVisuals(runFolder: string, page: string): Map<string, VisualContent> {
  const folder = pageFolder(runFolder);
  const visuals = new Map<string, VisualContent>();
  for (const visual of readPage(page).visuals) {
    const path = join(folder, visual.name);
    let content: VisualContent = { kind: "missing" };
    try {
      if (isFile(path)) {
        if (visual.name.endsWith(".svg")) content = { kind: "svg", bytes: readFileSync(path) };
        else if (visual.name.endsWith(".html")) content = { kind: "sketch", text: readFileSync(path, "utf8") };
      }
    } catch {
      // A visual that disappears while the command runs shows as missing.
    }
    visuals.set(visual.name, content);
  }
  return visuals;
}

/** The HTML of the page of a run. The link of the pull request is added only when the caller gives one. */
export function buildRunHtml(o: { run: string; runFolder: string; page: string; state: unknown; pullRequest?: string }): string {
  return buildPageHtml({ run: o.run, page: o.page, state: o.state, visuals: readVisuals(o.runFolder, o.page), pullRequest: o.pullRequest });
}
