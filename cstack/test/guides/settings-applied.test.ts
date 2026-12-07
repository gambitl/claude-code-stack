import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ownedValueProblems, ownedValuesApply } from "../helpers/owned-values.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");

function filesUnder(dir: string, skip: (path: string) => boolean): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (skip(path)) return [];
    return e.isDirectory() ? filesUnder(path, skip) : [path];
  });
}

/** Every owned phrase, and every "rebase" without "integration", with its file. */
export function scan(folders: string[], base: string, skip: (path: string) => boolean = () => false): string[] {
  const failures: string[] = [];
  for (const file of folders.flatMap((f) => filesUnder(f, skip))) {
    const messages = new Set(ownedValueProblems(readFileSync(file, "utf8")).map((p) => p.message));
    for (const message of messages) failures.push(`${relative(base, file)}: ${message}`);
  }
  return failures;
}

describe("settings values stay in the settings file", () => {
  it("reports a fixture guide that says 'in English'", () => {
    const folder = join(here, "..", "fixtures", "guides", "owned-value");
    const failures = scan([folder], folder);
    expect(failures).toContain('plan.md: "in English" belongs to the settings file');
    expect(failures).toContain('plan.md: "rebase" without the integration setting');
  });

  it("finds no owned value in the real skill and guides", () => {
    // Match on the path inside the package, so a parent folder of the checkout never skips everything.
    const skip = (path: string) => {
      const fromRepo = ["cstack", ...relative(root, path).split(sep)].join("/");
      return statSync(path).isFile() && !ownedValuesApply(fromRepo);
    };
    const folders = [
      join(root, "guides", "resolve-issue"),
      join(root, "skills", "resolve-issue"),
    ];
    const scanned = folders.flatMap((f) => filesUnder(f, skip)).map((f) => relative(root, f).split(sep).join("/"));
    expect(scanned).toContain("guides/resolve-issue/update-branch.md");
    expect(scan(folders, root, skip)).toEqual([]);
  });

  it("makes the entry skill point to the settings", () => {
    const text = readFileSync(join(root, "skills", "resolve-issue", "SKILL.md"), "utf8");
    expect(text).toContain(".cstack/settings.json");
    expect(text).toContain("cstack next");
    expect(text).toContain("win over");
  });
});
