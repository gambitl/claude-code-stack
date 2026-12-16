import { randomBytes } from "node:crypto";
import { closeSync, lstatSync, openSync, readdirSync, renameSync, rmSync, writeSync } from "node:fs";
import { join } from "node:path";
import { VISUAL_NAME } from "./read.js";

export const PAGE_FOLDER = "page";
export const PAGE_FILE = "page.md";

/** The folder that holds the stored page of a run. */
export const pageFolder = (runFolder: string): string => join(runFolder, PAGE_FOLDER);

// WHY: the temporary file has a random name and is created with the flag `wx`, so a link planted at that name is never followed.
// The rename then replaces a link planted at the final name instead of writing through it.
function writeThroughTemporary(folder: string, name: string, content: string | Buffer): void {
  const data = typeof content === "string" ? Buffer.from(content) : content;
  const temporary = join(folder, `.${name}.${randomBytes(8).toString("hex")}.tmp`);
  const fd = openSync(temporary, "wx");
  try {
    writeSync(fd, data);
  } catch (error) {
    closeSync(fd);
    rmSync(temporary, { force: true });
    throw error;
  }
  closeSync(fd);
  try {
    renameSync(temporary, join(folder, name));
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }
}

/**
 * Writes each visual, then the page, then removes the old visuals that the page no longer names.
 * The caller holds the lock and has checked that `folder` is a real folder.
 */
export function storePage(
  folder: string,
  page: string,
  visuals: { name: string; bytes: Buffer }[],
): { stored: string[]; removed: string[] } {
  const stored: string[] = [];
  for (const visual of visuals) {
    writeThroughTemporary(folder, visual.name, visual.bytes);
    stored.push(visual.name);
  }
  writeThroughTemporary(folder, PAGE_FILE, page);
  stored.push(PAGE_FILE);
  const kept = new Set(visuals.map((visual) => visual.name.toLowerCase()));
  const removed: string[] = [];
  for (const name of readdirSync(folder).sort()) {
    if (!VISUAL_NAME.test(name) || kept.has(name.toLowerCase())) continue;
    if (!lstatSync(join(folder, name)).isFile()) continue;
    rmSync(join(folder, name), { force: true });
    removed.push(name);
  }
  return { stored, removed };
}
