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

describe("the plan file is gone", () => {
  it("has no file under src that imports from a folder named plan", () => {
    const importsPlan = /from\s+["'](?:\.\.?\/)+(?:[\w-]+\/)*plan\/[^"']*["']/;
    const offenders = sourceFiles(src).filter((file) => importsPlan.test(readFileSync(file, "utf8")));
    expect(offenders.map((file) => file.slice(src.length - 3))).toEqual([]);
  });

  it("has no command with the flag --plan", () => {
    expect(COMMANDS.filter((command) => command.flags.includes("--plan")).map((command) => command.usage)).toEqual([]);
  });
});
