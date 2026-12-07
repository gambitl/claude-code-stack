import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

export interface ChangedTestInput {
  root: string;
  runDir: string;
  unit: number;
  testFile: string;
  /** The fingerprint of the test file that red.json saved, when it saved one. */
  savedSha256: string | undefined;
  /** The fingerprint of the test file now. */
  currentSha256: string;
  /** The commit that red.json saved. */
  savedCommit: string | undefined;
}

/**
 * Returns the reason why cstack cannot check a test that changed after the red run, or undefined when the test did not
 * change or when every check passes. The reason is the sentence that goes before the restart text.
 */
export function changedTestRefusal(input: ChangedTestInput): string | undefined {
  const { root, runDir, unit, testFile, savedSha256, currentSha256, savedCommit } = input;
  if (savedSha256 !== undefined && savedSha256 === currentSha256) return undefined;
  const tail = "Nothing is saved, and any earlier passing run is deleted.";
  let copy: Buffer | undefined;
  try {
    copy = readFileSync(join(runDir, "units", String(unit), "red-test"));
  } catch {
    copy = undefined;
  }
  if (copy === undefined || savedSha256 === undefined) {
    return `The failing run of unit ${unit} holds no copy of the test file ${testFile}, because an older cstack saved it. So cstack cannot check the change of the test. ${tail}`;
  }
  if (createHash("sha256").update(copy).digest("hex") !== savedSha256) {
    return `The copy of the test file in the failing run of unit ${unit} does not match the fingerprint that the failing run saved. So cstack cannot check the change of the test. ${tail}`;
  }
  const commit = savedCommit ?? "";
  const found = spawnSync("git", ["cat-file", "-e", `${commit}^{commit}`], { cwd: root });
  if (commit === "" || found.status !== 0) {
    return `git cannot read the commit ${commit} that the failing run of unit ${unit} saved. So cstack cannot put the code of the unit back as it was at the red step. ${tail}`;
  }
  return undefined;
}
