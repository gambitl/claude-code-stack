import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COMMANDS } from "../src/manifest.js";

const src = join(import.meta.dirname, "../src");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? sourceFiles(join(dir, entry.name)) : entry.name.endsWith(".ts") ? [join(dir, entry.name)] : [],
  );
}

// Every file counts, not only the markdown: the setup script of an eval once wrote a plan in docs/plans/.
function textFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? textFiles(join(dir, entry.name)) : entry.isFile() ? [join(dir, entry.name)] : [],
  );
}

describe("the plan file is gone", () => {
  it("has no file under src that imports from a folder named plan", () => {
    const importsPlan = /from\s+["'](?:\.\.?\/)+(?:[\w-]+\/)*plan\/[^"']*["']/;
    const offenders = sourceFiles(src).filter((file) => importsPlan.test(readFileSync(file, "utf8")));
    expect(offenders.map((file) => file.slice(src.length - 3))).toEqual([]);
  });

  it("has no command with the flag --plan", () => {
    expect(COMMANDS.filter((command) => command.flags.includes("--plan")).map((command) => command.usage)).toEqual([]);
  });

  it("has no skill or guide that names docs/plans/, templates/plan.md or the plan file", () => {
    const words = ["docs/plans/", "templates/plan.md", "the plan file"];
    const root = join(src, "..");
    const offenders = [join(root, "skills"), join(root, "guides")]
      .flatMap((dir) => textFiles(dir))
      .flatMap((file) => {
        const text = readFileSync(file, "utf8").toLowerCase();
        return words.filter((word) => text.includes(word)).map((word) => `${file.slice(root.length + 1)} names ${word}`);
      });
    expect(offenders).toEqual([]);
  });
});
